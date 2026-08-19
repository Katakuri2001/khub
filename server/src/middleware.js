import { User } from './models.js';
import { env } from './config/env.js';
import { verifyJwtToken } from './utils/auth.js';

function getBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

function getTokenFromRequest(req) {
  const fromHeader = getBearerToken(req);
  if (fromHeader) return fromHeader;
  if (req.cookies?.token) return req.cookies.token;
  if (req.cookies?.accessToken) return req.cookies.accessToken;
  return '';
}

export async function authenticateToken(req, res, next) {
  try {
    const token = getTokenFromRequest(req);
    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const decoded = verifyJwtToken(token, env.JWT_SECRET);
    if (decoded.tokenUse !== 'access') {
      return res.status(401).json({ message: 'Invalid token type' });
    }

    const user = await User.findById(decoded.sub || decoded.userId);
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }

    if (user.status !== 'active') {
      return res.status(401).json({ message: 'Account is no longer active' });
    }

    req.user = user;
    req.auth = { user, token };
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

export async function authenticateOptional(req, res, next) {
  try {
    const token = getTokenFromRequest(req);
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = verifyJwtToken(token, env.JWT_SECRET);
    if (decoded.tokenUse !== 'access') {
      req.user = null;
      return next();
    }

    const user = await User.findById(decoded.sub || decoded.userId);
    if (!user || user.status !== 'active') {
      req.user = null;
      return next();
    }

    req.user = user;
    req.auth = { user, token };
    return next();
  } catch (error) {
    req.user = null;
    return next();
  }
}

function hasRole(user, roles) {
  if (!user) return false;
  if (!roles?.length) return false;
  if (roles.includes(user.role)) return true;
  if (user.role === 'admin') return true;
  return false;
}

export function checkRole(roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!hasRole(req.user, roles)) {
      return res.status(403).json({ message: 'Permission denied' });
    }

    return next();
  };
}

export function requireRole(...roles) {
  return checkRole(roles);
}
