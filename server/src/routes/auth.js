import express from 'express';
import rateLimit from 'express-rate-limit';
import { RefreshSession, User } from '../models.js';
import { authenticateOptional, authenticateToken } from '../middleware.js';
import { env } from '../config/env.js';
import {
  buildJwtPayload,
  comparePassword,
  createJwtToken,
  generateRandomToken,
  hashPassword,
  hashToken,
  isPasswordStrong,
  normalizeEmail,
  parseExpiresIn,
  sanitizeUser,
  verifyJwtToken
} from '../utils/auth.js';

const router = express.Router();
const createLimiter = (limit, windowMs = 15 * 60 * 1000) => rateLimit({
  windowMs,
  max: limit,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests. Please try again later.' }
});

const loginLimiter = createLimiter(env.AUTH_LOGIN_RATE_LIMIT);
const registerLimiter = createLimiter(env.AUTH_REGISTER_RATE_LIMIT);
const refreshLimiter = createLimiter(env.AUTH_REFRESH_RATE_LIMIT);
const passwordResetLimiter = createLimiter(env.AUTH_PASSWORD_RESET_RATE_LIMIT);
const passwordResetConfirmLimiter = createLimiter(env.AUTH_PASSWORD_RESET_CONFIRM_RATE_LIMIT);
const emailVerificationLimiter = createLimiter(env.AUTH_EMAIL_VERIFICATION_RATE_LIMIT);

function getCookieOptions(maxAge) {
  const sameSite = env.AUTH_COOKIE_SAME_SITE === 'none' && !env.AUTH_COOKIE_SECURE
    ? 'lax'
    : env.AUTH_COOKIE_SAME_SITE;

  return {
    httpOnly: true,
    secure: env.AUTH_COOKIE_SECURE,
    sameSite,
    path: env.AUTH_COOKIE_PATH,
    domain: env.AUTH_COOKIE_DOMAIN || undefined,
    maxAge
  };
}

function setAuthCookies(res, accessToken, refreshToken) {
  const accessMaxAge = parseExpiresIn(env.JWT_EXPIRES_IN);
  const refreshMaxAge = parseExpiresIn(env.JWT_REFRESH_EXPIRES_IN);

  res.cookie('token', accessToken, getCookieOptions(accessMaxAge));
  res.cookie('accessToken', accessToken, getCookieOptions(accessMaxAge));
  res.cookie('refreshToken', refreshToken, getCookieOptions(refreshMaxAge));
}

function clearAuthCookies(res) {
  res.clearCookie('token', { path: env.AUTH_COOKIE_PATH, domain: env.AUTH_COOKIE_DOMAIN || undefined });
  res.clearCookie('accessToken', { path: env.AUTH_COOKIE_PATH, domain: env.AUTH_COOKIE_DOMAIN || undefined });
  res.clearCookie('refreshToken', { path: env.AUTH_COOKIE_PATH, domain: env.AUTH_COOKIE_DOMAIN || undefined });
}

async function issueTokens(user, req) {
  const accessToken = createJwtToken(buildJwtPayload(user, 'access'), env.JWT_SECRET, env.JWT_EXPIRES_IN);
  const refreshToken = createJwtToken(buildJwtPayload(user, 'refresh'), env.JWT_REFRESH_SECRET, env.JWT_REFRESH_EXPIRES_IN);
  const expiresAt = new Date(Date.now() + parseExpiresIn(env.JWT_REFRESH_EXPIRES_IN));

  await RefreshSession.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt,
    userAgent: req.get('user-agent'),
    ipAddress: req.ip
  });

  return { accessToken, refreshToken };
}

function normalizeRole(role, currentUser) {
  const normalizedRole = String(role || 'user').trim().toLowerCase();
  const allowedRoles = ['user', 'teacher', 'sub-admin', 'admin'];
  if (!allowedRoles.includes(normalizedRole)) {
    throw new Error('Invalid role');
  }

  if (normalizedRole === 'admin' || normalizedRole === 'sub-admin') {
    if (!currentUser || currentUser.role !== 'admin') {
      throw new Error('Only admins can create admin or sub-admin accounts');
    }
  }

  return normalizedRole;
}

function sanitizeAuthResponse(user, accessToken, refreshToken) {
  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user)
  };
}

router.post('/register', registerLimiter, authenticateOptional, async (req, res) => {
  try {
    const { username, name, email, password, role = 'user' } = req.body;
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    if (!isPasswordStrong(password)) {
      return res.status(400).json({ message: 'Password must be at least 12 characters and include lower/upper case, a number, and a special character' });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    const finalRole = normalizeRole(role, req.user || null);
    const hashedPassword = await hashPassword(password);
    const user = await User.create({
      username: username || name || 'User',
      name: name || username || 'User',
      email: normalizedEmail,
      passwordHash: hashedPassword,
      password: null,
      role: finalRole,
      status: 'active',
      emailVerifiedAt: null
    });

    const { accessToken, refreshToken } = await issueTokens(user, req);
    setAuthCookies(res, accessToken, refreshToken);
    return res.status(201).json(sanitizeAuthResponse(user, accessToken, refreshToken));
  } catch (error) {
    if (error.message.includes('Only admins can create')) {
      return res.status(403).json({ message: error.message });
    }
    if (error.message.includes('Invalid role')) {
      return res.status(400).json({ message: error.message });
    }
    console.error('Register failed', error.message);
    return res.status(500).json({ message: 'Unable to create account' });
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+password +passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const passwordHash = user.passwordHash || user.password;
    if (!passwordHash) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const validPassword = await comparePassword(password, passwordHash);
    if (!validPassword) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (user.status !== 'active') {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    const { accessToken, refreshToken } = await issueTokens(user, req);
    setAuthCookies(res, accessToken, refreshToken);
    return res.json(sanitizeAuthResponse(user, accessToken, refreshToken));
  } catch (error) {
    console.error('Login failed', error.message);
    return res.status(500).json({ message: 'Unable to sign in' });
  }
});

router.post('/refresh', refreshLimiter, async (req, res) => {
  try {
    const refreshToken = req.body.refreshToken || req.cookies.refreshToken || req.headers['x-refresh-token'];
    if (!refreshToken) {
      return res.status(401).json({ message: 'Refresh token required' });
    }

    const decoded = verifyJwtToken(refreshToken, env.JWT_REFRESH_SECRET);
    if (decoded.tokenUse !== 'refresh') {
      return res.status(401).json({ message: 'Invalid token type' });
    }

    const session = await RefreshSession.findOne({ tokenHash: hashToken(refreshToken), revokedAt: null }).sort({ createdAt: -1 });
    if (!session || session.expiresAt <= new Date()) {
      return res.status(401).json({ message: 'Invalid or expired refresh token' });
    }

    const user = await User.findById(session.userId).select('+password +passwordHash');
    if (!user || user.status !== 'active') {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    session.revokedAt = new Date();
    session.lastUsedAt = new Date();
    await session.save();

    const { accessToken, refreshToken: nextRefreshToken } = await issueTokens(user, req);
    setAuthCookies(res, accessToken, nextRefreshToken);
    return res.json(sanitizeAuthResponse(user, accessToken, nextRefreshToken));
  } catch (error) {
    console.error('Refresh failed', error.message);
    return res.status(401).json({ message: 'Invalid or expired refresh token' });
  }
});

router.post('/logout', async (req, res) => {
  try {
    const refreshToken = req.body.refreshToken || req.cookies.refreshToken;
    if (refreshToken) {
      await RefreshSession.updateMany(
        { tokenHash: hashToken(refreshToken), revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }

    const accessToken = req.body.accessToken || req.cookies.token || req.cookies.accessToken;
    if (accessToken) {
      try {
        const decoded = verifyJwtToken(accessToken, env.JWT_SECRET);
        if (decoded.sub) {
          await RefreshSession.updateMany(
            { userId: decoded.sub, revokedAt: null },
            { $set: { revokedAt: new Date() } }
          );
        }
      } catch (error) {
        // Ignore invalid access token during logout.
      }
    }

    clearAuthCookies(res);
    return res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout failed', error.message);
    clearAuthCookies(res);
    return res.status(500).json({ message: 'Unable to logout' });
  }
});

router.post('/validate', authenticateToken, async (req, res) => {
  try {
    return res.json({ valid: true, user: sanitizeUser(req.user) });
  } catch (error) {
    console.error('Token validation failed', error.message);
    return res.status(500).json({ message: 'Unable to validate session' });
  }
});

router.get('/me', authenticateToken, async (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

router.post('/password-reset/request', passwordResetLimiter, async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(req.body.email);
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (user) {
      const resetToken = generateRandomToken();
      user.passwordResetTokenHash = hashToken(resetToken);
      user.passwordResetTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await user.save({ validateBeforeSave: false });
    }

    return res.json({ message: 'If an account exists, password reset instructions have been sent.' });
  } catch (error) {
    console.error('Password reset request failed', error.message);
    return res.status(500).json({ message: 'Unable to process password reset request' });
  }
});

router.post('/password-reset/confirm', passwordResetConfirmLimiter, async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ message: 'Token and password are required' });
    }

    if (!isPasswordStrong(password)) {
      return res.status(400).json({ message: 'Password must be at least 12 characters and include lower/upper case, a number, and a special character' });
    }

    const user = await User.findOne({
      passwordResetTokenHash: hashToken(token),
      passwordResetTokenExpiresAt: { $gt: new Date() }
    }).select('+password +passwordHash');

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    user.passwordHash = await hashPassword(password);
    user.password = null;
    user.passwordResetTokenHash = null;
    user.passwordResetTokenExpiresAt = null;
    await user.save({ validateBeforeSave: false });
    await RefreshSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });

    return res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Password reset confirmation failed', error.message);
    return res.status(500).json({ message: 'Unable to reset password' });
  }
});

router.post('/email-verification/resend', emailVerificationLimiter, async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(req.body.email);
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (user && !user.emailVerifiedAt) {
      const verificationToken = generateRandomToken();
      user.emailVerificationTokenHash = hashToken(verificationToken);
      user.emailVerificationTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await user.save({ validateBeforeSave: false });
    }

    return res.json({ message: 'If an account exists, verification instructions have been sent.' });
  } catch (error) {
    console.error('Email verification resend failed', error.message);
    return res.status(500).json({ message: 'Unable to resend verification email' });
  }
});

router.post('/email-verification/confirm', async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ message: 'Verification token is required' });
    }

    const user = await User.findOne({
      emailVerificationTokenHash: hashToken(token),
      emailVerificationTokenExpiresAt: { $gt: new Date() }
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired verification token' });
    }

    user.emailVerifiedAt = new Date();
    user.emailVerificationTokenHash = null;
    user.emailVerificationTokenExpiresAt = null;
    await user.save({ validateBeforeSave: false });

    return res.json({ message: 'Email verified successfully' });
  } catch (error) {
    console.error('Email verification failed', error.message);
    return res.status(500).json({ message: 'Unable to verify email' });
  }
});

router.post('/signup', async (req, res) => {
  req.url = '/register';
  return router.handle(req, res);
});

router.post('/signin', async (req, res) => {
  req.url = '/login';
  return router.handle(req, res);
});

export default router;
