import bcrypt from 'bcryptjs';

const DEFAULT_ACCESS_EXPIRES_IN = '15m';
const DEFAULT_REFRESH_EXPIRES_IN = '7d';
const DEFAULT_BCRYPT_ROUNDS = 12;
const DEFAULT_COOKIE_PATH = '/';
const DEFAULT_COOKIE_SAME_SITE = 'None';
const DEFAULT_COOKIE_SECURE = 'true';
const DEFAULT_ALLOWED_METHODS = 'GET,POST,PUT,PATCH,DELETE,OPTIONS';
const DEFAULT_ALLOWED_HEADERS =
  'Content-Type,Authorization,X-Requested-With,X-Refresh-Token,Cookie';

const rateLimitStore = new Map();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function parseExpiresIn(value) {
  if (!value) return 0;
  const trimmed = String(value).trim();
  const match = /^([0-9]+)([smhd])$/.exec(trimmed);
  if (!match) {
    const number = Number(trimmed);
    return Number.isFinite(number) ? number * 1000 : 0;
  }
  const amount = Number(match[1]);
  const unit = match[2];
  switch (unit) {
    case 's': return amount * 1000;
    case 'm': return amount * 60 * 1000;
    case 'h': return amount * 60 * 60 * 1000;
    case 'd': return amount * 24 * 60 * 60 * 1000;
    default: return amount * 1000;
  }
}

function base64UrlEncode(data) {
  const base64 = btoa(String.fromCharCode(...data));
  return base64.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64Encode(bytes) {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function hmacSign(secret, data) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return base64UrlEncode(new Uint8Array(signature));
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i];
  }
  return result === 0;
}

async function verifyJwtSignature(secret, data, signature) {
  const expected = await hmacSign(secret, data);
  const expectedBytes = new TextEncoder().encode(expected);
  const actualBytes = new TextEncoder().encode(signature);
  return timingSafeEqual(expectedBytes, actualBytes);
}

function encodeJson(data) {
  return base64UrlEncode(new TextEncoder().encode(JSON.stringify(data)));
}

function decodeJson(value) {
  const bytes = base64UrlDecode(value);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text);
}

function getCookieValue(request, name) {
  const cookieHeader = request.headers.get('Cookie') || '';
  const cookies = cookieHeader.split(';').map((cookie) => cookie.trim());
  for (const cookie of cookies) {
    const [key, ...rest] = cookie.split('=');
    if (key === name) {
      return rest.join('=');
    }
  }
  return '';
}

function getBearerToken(request) {
  const authorization = request.headers.get('Authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : '';
}

function parseNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : fallback;
}

function getRateLimitKey(request, action) {
  const ip =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For') ||
    'anonymous';
  return `${action}:${ip}`;
}

function recordRateLimit(request, action, count) {
  const key = getRateLimitKey(request, action);
  const now = Date.now();
  const record = rateLimitStore.get(key) || [];
  const validSince = now - RATE_LIMIT_WINDOW_MS;
  const filtered = record.filter((timestamp) => timestamp > validSince);
  filtered.push(now);
  rateLimitStore.set(key, filtered);
  return filtered.length <= count;
}

function getRateLimit(request, config, action) {
  const count = parseNumber(config[action], 0);
  return { action, count };
}

function isRateLimited(request, config, action) {
  const limit = getRateLimit(request, config, action);
  if (!limit.count) return false;
  return !recordRateLimit(request, limit.action, limit.count);
}

function createHeaders(origin, extra = {}) {
  const headers = new Headers(extra);
  if (origin) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Vary', 'Origin');
  }
  headers.set('Access-Control-Allow-Credentials', 'true');
  headers.set('Access-Control-Allow-Methods', DEFAULT_ALLOWED_METHODS);
  headers.set('Access-Control-Allow-Headers', DEFAULT_ALLOWED_HEADERS);
  return headers;
}

function buildResponse(body, status = 200, headers = {}) {
  const headerObject = {};
  if (headers instanceof Headers) {
    for (const [key, value] of headers.entries()) {
      headerObject[key] = value;
    }
  } else {
    Object.assign(headerObject, headers);
  }

  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headerObject,
    },
  });
}

function createCookieHeader(name, value, maxAge, cookieConfig) {
  const parts = [
    `${name}=${value}`,
    `Path=${cookieConfig.path}`,
    'HttpOnly',
    `SameSite=${cookieConfig.sameSite}`,
  ];
  if (cookieConfig.secure) {
    parts.push('Secure');
  }
  if (cookieConfig.domain) {
    parts.push(`Domain=${cookieConfig.domain}`);
  }
  if (Number.isFinite(maxAge)) {
    parts.push(`Max-Age=${Math.max(0, Math.floor(maxAge / 1000))}`);
  }
  return parts.join('; ');
}

function clearCookieHeader(name, cookieConfig) {
  const parts = [
    `${name}=;`,
    `Path=${cookieConfig.path}`,
    'SameSite=' + cookieConfig.sameSite,
    'HttpOnly',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (cookieConfig.secure) {
    parts.push('Secure');
  }
  if (cookieConfig.domain) {
    parts.push(`Domain=${cookieConfig.domain}`);
  }
  return parts.join('; ');
}

async function hashToken(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return base64UrlEncode(new Uint8Array(digest));
}

async function hashPassword(password, saltRounds) {
  return new Promise((resolve, reject) => {
    bcrypt.hash(password, saltRounds, (error, hash) => {
      if (error) return reject(error);
      resolve(hash);
    });
  });
}

async function comparePassword(password, hash) {
  return new Promise((resolve, reject) => {
    bcrypt.compare(password, hash, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
  });
}

function generateRandomToken() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(48));
  return base64UrlEncode(randomBytes);
}

function sanitizeUser(user) {
  if (!user) return null;
  const data = user;
  delete data.passwordHash;
  delete data.password;
  return { ...data, role: normalizeRole(data.role) };
}

function validateConfig(config) {
  if (!config.jwtSecret || !config.jwtRefreshSecret) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must both be configured');
  }
  if (config.jwtSecret === config.jwtRefreshSecret) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different');
  }
}

function getConfig(env) {
  const config = {
    accessTokenExpiresIn: env.JWT_EXPIRES_IN || DEFAULT_ACCESS_EXPIRES_IN,
    refreshTokenExpiresIn: env.JWT_REFRESH_EXPIRES_IN || DEFAULT_REFRESH_EXPIRES_IN,
    jwtSecret: env.JWT_SECRET,
    jwtRefreshSecret: env.JWT_REFRESH_SECRET,
    frontendUrl: env.FRONTEND_URL || '',
    corsOrigins: String(env.CORS_ORIGINS || env.FRONTEND_URL || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    cookiePath: env.AUTH_COOKIE_PATH || DEFAULT_COOKIE_PATH,
    cookieSameSite: env.AUTH_COOKIE_SAME_SITE || DEFAULT_COOKIE_SAME_SITE,
    cookieSecure: env.AUTH_COOKIE_SECURE === 'false' ? false : true,
    cookieDomain: env.AUTH_COOKIE_DOMAIN || '',
    legacyBackendUrl: env.LEGACY_BACKEND_URL || '',
    bcryptRounds: parseNumber(env.BCRYPT_ROUNDS, DEFAULT_BCRYPT_ROUNDS),
    AUTH_LOGIN_RATE_LIMIT: parseNumber(env.AUTH_LOGIN_RATE_LIMIT, 10),
    AUTH_REGISTER_RATE_LIMIT: parseNumber(env.AUTH_REGISTER_RATE_LIMIT, 5),
    AUTH_REFRESH_RATE_LIMIT: parseNumber(env.AUTH_REFRESH_RATE_LIMIT, 10),
    AUTH_PASSWORD_RESET_RATE_LIMIT: parseNumber(env.AUTH_PASSWORD_RESET_RATE_LIMIT, 5),
    AUTH_PASSWORD_RESET_CONFIRM_RATE_LIMIT: parseNumber(
      env.AUTH_PASSWORD_RESET_CONFIRM_RATE_LIMIT,
      5
    ),
    AUTH_EMAIL_VERIFICATION_RATE_LIMIT: parseNumber(
      env.AUTH_EMAIL_VERIFICATION_RATE_LIMIT,
      5
    ),
    SUPPORT_RATE_LIMIT: parseNumber(env.SUPPORT_RATE_LIMIT, 5),
  };

  validateConfig(config);
  return config;
}

function getAllowedOrigin(request, config) {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  const allowed = config.corsOrigins.length ? config.corsOrigins.includes(origin) : origin;
  return allowed ? origin : null;
}

function buildCookieConfig(config) {
  return {
    path: config.cookiePath,
    sameSite: config.cookieSameSite,
    domain: config.cookieDomain,
    secure: config.cookieSecure,
  };
}

function buildJwtPayload(user, tokenUse, expiresIn) {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + Math.floor(parseExpiresIn(expiresIn) / 1000);
  return {
    sub: user.id,
    email: user.email,
    role: user.role,
    tokenUse,
    jti: crypto.randomUUID(),
    iat: now,
    exp,
  };
}

async function createJwtToken(payload, secret) {
  const header = encodeJson({ alg: 'HS256', typ: 'JWT' });
  const body = encodeJson(payload);
  const signature = await hmacSign(secret, `${header}.${body}`);
  return `${header}.${body}.${signature}`;
}

async function verifyJwtToken(token, secret) {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format');
  }
  const [headerPart, payloadPart, signature] = parts;
  const header = decodeJson(headerPart);
  if (header.alg !== 'HS256' || header.typ !== 'JWT') {
    throw new Error('Invalid token header');
  }
  const payload = decodeJson(payloadPart);
  const valid = await verifyJwtSignature(secret, `${headerPart}.${payloadPart}`, signature);
  if (!valid) {
    throw new Error('Invalid token signature');
  }
  if (payload.exp && Date.now() / 1000 > payload.exp) {
    throw new Error('Token expired');
  }
  return payload;
}

async function queryUserByEmail(db, email) {
  return db.prepare('SELECT * FROM users WHERE email = ? AND deletedAt IS NULL').bind(email).first();
}

async function queryUserById(db, id) {
  return db.prepare('SELECT * FROM users WHERE id = ? AND deletedAt IS NULL').bind(id).first();
}

function normalizeRole(role) {
  return String(role || 'user').toLowerCase() === 'sub-admin'
    ? 'subadmin'
    : String(role || 'user').toLowerCase();
}

async function issueTokens(db, user, request, config) {
  const accessToken = await createJwtToken(
    buildJwtPayload(user, 'access', config.accessTokenExpiresIn),
    config.jwtSecret
  );
  const refreshToken = await createJwtToken(
    buildJwtPayload(user, 'refresh', config.refreshTokenExpiresIn),
    config.jwtRefreshSecret
  );
  const expiresAt = new Date(
    Date.now() + parseExpiresIn(config.refreshTokenExpiresIn)
  ).toISOString();

  await insertRefreshSession(db, {
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash: await hashToken(refreshToken),
    createdAt: new Date().toISOString(),
    expiresAt,
    revokedAt: null,
    lastUsedAt: null,
    userAgent: request.headers.get('User-Agent') || '',
    ipAddress:
      request.headers.get('CF-Connecting-IP') ||
      request.headers.get('X-Forwarded-For') ||
    '',
  });

  return { accessToken, refreshToken };
}

async function authenticateAccessToken(request, env) {
  const config = getConfig(env);
  const token = getBearerToken(request);
  if (!token) return null;
  try {
    const decoded = await verifyJwtToken(token, config.jwtSecret);
    if (decoded.tokenUse !== 'access') {
      throw new Error('Invalid token type');
    }
    const user = await queryUserById(env.KHUB_DB, decoded.sub);
    if (!user || user.status !== 'active') {
      throw new Error('Invalid token');
    }
    return sanitizeUser(user);
  } catch {
    return null;
  }
}

async function authenticateOptional(request, env) {
  return authenticateAccessToken(request, env);
}

async function revokeRefreshSession(db, tokenHash) {
  await db.prepare(
    'UPDATE refresh_sessions SET revokedAt = ?, lastUsedAt = ? WHERE tokenHash = ? AND revokedAt IS NULL'
  )
    .bind(new Date().toISOString(), new Date().toISOString(), tokenHash)
    .run();
}

async function revokeUserRefreshSessions(db, userId) {
  await db.prepare(
    'UPDATE refresh_sessions SET revokedAt = ?, lastUsedAt = ? WHERE userId = ? AND revokedAt IS NULL'
  )
    .bind(new Date().toISOString(), new Date().toISOString(), userId)
    .run();
}

async function insertRefreshSession(db, session) {
  await db.prepare(
    'INSERT INTO refresh_sessions (id, userId, tokenHash, createdAt, expiresAt, revokedAt, lastUsedAt, userAgent, ipAddress) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(
      session.id,
      session.userId,
      session.tokenHash,
      session.createdAt,
      session.expiresAt,
      session.revokedAt,
      session.lastUsedAt,
      session.userAgent,
      session.ipAddress
    )
    .run();
}

async function insertTokenRow(db, table, row) {
  await db.prepare(
    `INSERT INTO ${table} (id, userId, tokenHash, expiresAt, usedAt, createdAt) VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(row.id, row.userId, row.tokenHash, row.expiresAt, row.usedAt, row.createdAt)
    .run();
}

async function findTokenRow(db, table, tokenHash) {
  return db.prepare(`SELECT * FROM ${table} WHERE tokenHash = ?`).bind(tokenHash).first();
}

async function markTokenUsed(db, table, tokenHash) {
  await db.prepare(
    `UPDATE ${table} SET usedAt = ? WHERE tokenHash = ? AND usedAt IS NULL`
  )
    .bind(new Date().toISOString(), tokenHash)
    .run();
}

async function updateUserPassword(db, userId, passwordHash) {
  await db.prepare(
    'UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?'
  )
    .bind(passwordHash, new Date().toISOString(), userId)
    .run();
}

async function markUserEmailVerified(db, userId) {
  await db.prepare(
    'UPDATE users SET emailVerifiedAt = ?, updatedAt = ? WHERE id = ?'
  )
    .bind(new Date().toISOString(), new Date().toISOString(), userId)
    .run();
}

export {
  DEFAULT_ACCESS_EXPIRES_IN,
  DEFAULT_REFRESH_EXPIRES_IN,
  DEFAULT_BCRYPT_ROUNDS,
  DEFAULT_COOKIE_PATH,
  DEFAULT_COOKIE_SAME_SITE,
  DEFAULT_COOKIE_SECURE,
  DEFAULT_ALLOWED_METHODS,
  DEFAULT_ALLOWED_HEADERS,
  rateLimitStore,
  RATE_LIMIT_WINDOW_MS,
  normalizeEmail,
  parseExpiresIn,
  base64UrlEncode,
  base64UrlDecode,
  base64Encode,
  hmacSign,
  timingSafeEqual,
  verifyJwtSignature,
  encodeJson,
  decodeJson,
  getCookieValue,
  getBearerToken,
  parseNumber,
  getRateLimitKey,
  recordRateLimit,
  getRateLimit,
  isRateLimited,
  createHeaders,
  buildResponse,
  createCookieHeader,
  clearCookieHeader,
  hashToken,
  hashPassword,
  comparePassword,
  generateRandomToken,
  sanitizeUser,
  validateConfig,
  getConfig,
  getAllowedOrigin,
  buildCookieConfig,
  buildJwtPayload,
  createJwtToken,
  verifyJwtToken,
  queryUserByEmail,
  queryUserById,
  normalizeRole,
  issueTokens,
  authenticateAccessToken,
  authenticateOptional,
  revokeRefreshSession,
  revokeUserRefreshSessions,
  insertRefreshSession,
  insertTokenRow,
  findTokenRow,
  markTokenUsed,
  updateUserPassword,
  markUserEmailVerified,
};
