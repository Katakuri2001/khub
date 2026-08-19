import bcrypt from 'bcryptjs';

const DEFAULT_ACCESS_EXPIRES_IN = '15m';
const DEFAULT_REFRESH_EXPIRES_IN = '7d';
const DEFAULT_BCRYPT_ROUNDS = 12;
const DEFAULT_COOKIE_PATH = '/';
const DEFAULT_COOKIE_SAME_SITE = 'None';
const DEFAULT_COOKIE_SECURE = 'true';
const DEFAULT_ALLOWED_METHODS = 'GET,POST,PUT,PATCH,DELETE,OPTIONS';
const DEFAULT_ALLOWED_HEADERS = 'Content-Type,Authorization,X-Requested-With,X-Refresh-Token,Cookie';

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
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'anonymous';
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
      ...headerObject
    }
  });
}

function createCookieHeader(name, value, maxAge, cookieConfig) {
  const parts = [`${name}=${value}`, `Path=${cookieConfig.path}`, `HttpOnly`, `SameSite=${cookieConfig.sameSite}`];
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
  const parts = [`${name}=; Path=${cookieConfig.path}`, `SameSite=${cookieConfig.sameSite}`, 'HttpOnly', 'Max-Age=0', 'Expires=Thu, 01 Jan 1970 00:00:00 GMT'];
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
  const { passwordHash, ...data } = user;
  return data;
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
    corsOrigins: String(env.CORS_ORIGINS || env.FRONTEND_URL || '').split(',').map((origin) => origin.trim()).filter(Boolean),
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
    AUTH_PASSWORD_RESET_CONFIRM_RATE_LIMIT: parseNumber(env.AUTH_PASSWORD_RESET_CONFIRM_RATE_LIMIT, 5),
    AUTH_EMAIL_VERIFICATION_RATE_LIMIT: parseNumber(env.AUTH_EMAIL_VERIFICATION_RATE_LIMIT, 5)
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
    secure: config.cookieSecure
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
    iat: now,
    exp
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
  return db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
}

async function queryUserById(db, id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
}

async function statementAll(statement) {
  const result = await statement.all();
  return result?.results ?? result;
}

function parseBoolean(value) {
  return value === 1 || value === '1' || value === true;
}

function serializePayments(payments) {
  if (Array.isArray(payments)) return JSON.stringify(payments);
  if (typeof payments === 'string') return payments;
  return JSON.stringify([]);
}

function deserializePayments(value) {
  if (!value) return [];
  try {
    return typeof value === 'string' ? JSON.parse(value) : value;
  } catch {
    return [];
  }
}

function normalizeCourse(row) {
  if (!row) return null;
  return {
    ...row,
    price: Number(row.price) || 0,
    parts: Number(row.parts) || 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

function normalizeNotification(row) {
  if (!row) return null;
  return {
    ...row,
    handled: parseBoolean(row.handled),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

function normalizeTeacher(row) {
  if (!row) return null;
  return {
    ...row,
    permitted: parseBoolean(row.permitted),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

function normalizeSubscription(row) {
  if (!row) return null;
  return {
    ...row,
    payments: deserializePayments(row.payments),
    active: parseBoolean(row.active),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

function normalizeUpload(row) {
  if (!row) return null;
  return {
    ...row,
    createdAt: row.createdAt
  };
}

async function queryAllRows(db, table, orderBy = 'createdAt DESC') {
  const result = await db.prepare(`SELECT * FROM ${table} ORDER BY ${orderBy}`).all();
  return result?.results ?? result;
}

async function queryRowById(db, table, id) {
  return db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
}

async function deleteRowById(db, table, id) {
  await db.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
}

async function insertUser(db, user) {
  await db.prepare(
    'INSERT INTO users (id, username, name, email, passwordHash, role, status, emailVerifiedAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(user.id, user.username, user.name, user.email, user.passwordHash, user.role, user.status, user.emailVerifiedAt, user.createdAt, user.updatedAt)
    .run();
}

async function insertRefreshSession(db, session) {
  await db.prepare(
    'INSERT INTO refresh_sessions (id, userId, tokenHash, createdAt, expiresAt, revokedAt, lastUsedAt, userAgent, ipAddress) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(session.id, session.userId, session.tokenHash, session.createdAt, session.expiresAt, session.revokedAt, session.lastUsedAt, session.userAgent, session.ipAddress)
    .run();
}

async function findRefreshSession(db, tokenHash) {
  return db.prepare('SELECT * FROM refresh_sessions WHERE tokenHash = ?').bind(tokenHash).first();
}

async function queryCourseById(db, id) {
  return normalizeCourse(await queryRowById(db, 'courses', id));
}

async function queryTeacherById(db, id) {
  return normalizeTeacher(await queryRowById(db, 'teachers', id));
}

async function querySubscriptionById(db, id) {
  return normalizeSubscription(await queryRowById(db, 'subscriptions', id));
}

async function queryUploadByFilename(db, filename) {
  return db.prepare('SELECT * FROM uploads WHERE filename = ? OR id = ?').bind(filename, filename).first();
}

async function listCourses(db) {
  return (await queryAllRows(db, 'courses')).map(normalizeCourse);
}

async function listTeachers(db) {
  return (await queryAllRows(db, 'teachers')).map(normalizeTeacher);
}

async function listNotifications(db) {
  return (await queryAllRows(db, 'notifications')).map(normalizeNotification);
}

async function listSubscriptions(db) {
  return (await queryAllRows(db, 'subscriptions')).map(normalizeSubscription);
}

async function listUploads(db) {
  return (await queryAllRows(db, 'uploads')).map(normalizeUpload);
}

async function insertCourse(db, course) {
  await db.prepare(
    'INSERT INTO courses (id, title, description, price, author, parts, cover, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(course.id, course.title, course.description, course.price, course.author, course.parts, course.cover, course.createdAt, course.updatedAt)
    .run();
}

async function updateCourse(db, id, patch) {
  const existing = await queryCourseById(db, id);
  if (!existing) return null;
  const updated = {
    ...existing,
    ...patch,
    price: patch.price !== undefined ? Number(patch.price) : existing.price,
    parts: patch.parts !== undefined ? Number(patch.parts) : existing.parts,
    updatedAt: new Date().toISOString()
  };
  await db.prepare(
    'UPDATE courses SET title = ?, description = ?, price = ?, author = ?, parts = ?, cover = ?, updatedAt = ? WHERE id = ?'
  )
    .bind(updated.title, updated.description, updated.price, updated.author, updated.parts, updated.cover, updated.updatedAt, id)
    .run();
  return updated;
}

async function deleteCourse(db, id) {
  await deleteRowById(db, 'courses', id);
}

async function insertTeacher(db, teacher) {
  await db.prepare(
    'INSERT INTO teachers (id, name, email, permitted, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(teacher.id, teacher.name, teacher.email, teacher.permitted ? 1 : 0, teacher.createdAt, teacher.updatedAt)
    .run();
}

async function updateTeacher(db, id, patch) {
  const existing = await queryTeacherById(db, id);
  if (!existing) return null;
  const updated = {
    ...existing,
    ...patch,
    permitted: patch.permitted !== undefined ? !!patch.permitted : existing.permitted,
    updatedAt: new Date().toISOString()
  };
  await db.prepare(
    'UPDATE teachers SET name = ?, email = ?, permitted = ?, updatedAt = ? WHERE id = ?'
  )
    .bind(updated.name, updated.email, updated.permitted ? 1 : 0, updated.updatedAt, id)
    .run();
  return updated;
}

async function insertNotification(db, notification) {
  await db.prepare(
    'INSERT INTO notifications (id, type, fromEmail, message, handled, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(notification.id, notification.type, notification.fromEmail, notification.message, notification.handled ? 1 : 0, notification.createdAt, notification.updatedAt)
    .run();
}

async function updateNotification(db, id, patch) {
  const existing = await db.prepare('SELECT * FROM notifications WHERE id = ?').bind(id).first();
  if (!existing) return null;
  const updated = {
    ...existing,
    ...patch,
    handled: patch.handled !== undefined ? !!patch.handled : parseBoolean(existing.handled),
    updatedAt: new Date().toISOString()
  };
  await db.prepare(
    'UPDATE notifications SET type = ?, fromEmail = ?, message = ?, handled = ?, updatedAt = ? WHERE id = ?'
  )
    .bind(updated.type, updated.fromEmail, updated.message, updated.handled ? 1 : 0, updated.updatedAt, id)
    .run();
  return normalizeNotification(updated);
}

async function insertSubscription(db, subscription) {
  await db.prepare(
    'INSERT INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(subscription.id, subscription.courseId, subscription.userEmail, subscription.paymentPlan, serializePayments(subscription.payments), subscription.active ? 1 : 0, subscription.createdAt, subscription.updatedAt)
    .run();
}

async function updateSubscription(db, id, patch) {
  const existing = await querySubscriptionById(db, id);
  if (!existing) return null;
  const updated = {
    ...existing,
    ...patch,
    payments: patch.payments !== undefined ? patch.payments : existing.payments,
    active: patch.active !== undefined ? !!patch.active : existing.active,
    updatedAt: new Date().toISOString()
  };
  await db.prepare(
    'UPDATE subscriptions SET courseId = ?, userEmail = ?, paymentPlan = ?, payments = ?, active = ?, updatedAt = ? WHERE id = ?'
  )
    .bind(updated.courseId, updated.userEmail, updated.paymentPlan, serializePayments(updated.payments), updated.active ? 1 : 0, updated.updatedAt, id)
    .run();
  return normalizeSubscription(updated);
}

async function insertUpload(db, upload) {
  await db.prepare(
    'INSERT INTO uploads (id, filename, originalName, url, contentType, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(upload.id, upload.filename, upload.originalName, upload.url, upload.contentType, upload.createdAt)
    .run();
}

async function deleteUpload(db, identifier) {
  await db.prepare('DELETE FROM uploads WHERE filename = ? OR id = ?').bind(identifier, identifier).run();
}

async function clearAllUploads(db) {
  await db.prepare('DELETE FROM uploads').run();
}

async function revokeRefreshSession(db, tokenHash) {
  await db.prepare('UPDATE refresh_sessions SET revokedAt = ?, lastUsedAt = ? WHERE tokenHash = ? AND revokedAt IS NULL')
    .bind(new Date().toISOString(), new Date().toISOString(), tokenHash)
    .run();
}

async function revokeUserRefreshSessions(db, userId) {
  await db.prepare('UPDATE refresh_sessions SET revokedAt = ?, lastUsedAt = ? WHERE userId = ? AND revokedAt IS NULL')
    .bind(new Date().toISOString(), new Date().toISOString(), userId)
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
  await db.prepare(`UPDATE ${table} SET usedAt = ? WHERE tokenHash = ? AND usedAt IS NULL`).bind(new Date().toISOString(), tokenHash).run();
}

async function updateUserPassword(db, userId, passwordHash) {
  await db.prepare('UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?').bind(passwordHash, new Date().toISOString(), userId).run();
}

async function markUserEmailVerified(db, userId) {
  await db.prepare('UPDATE users SET emailVerifiedAt = ?, updatedAt = ? WHERE id = ?').bind(new Date().toISOString(), new Date().toISOString(), userId).run();
}

async function issueTokens(db, user, request, config) {
  const accessToken = await createJwtToken(buildJwtPayload(user, 'access', config.accessTokenExpiresIn), config.jwtSecret);
  const refreshToken = await createJwtToken(buildJwtPayload(user, 'refresh', config.refreshTokenExpiresIn), config.jwtRefreshSecret);
  const expiresAt = new Date(Date.now() + parseExpiresIn(config.refreshTokenExpiresIn)).toISOString();

  await insertRefreshSession(db, {
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash: await hashToken(refreshToken),
    createdAt: new Date().toISOString(),
    expiresAt,
    revokedAt: null,
    lastUsedAt: null,
    userAgent: request.headers.get('User-Agent') || '',
    ipAddress: request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || ''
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

async function handleRegister(request, env, origin) {
  const config = getConfig(env);
  if (isRateLimited(request, config, 'AUTH_REGISTER_RATE_LIMIT')) {
    return buildResponse({ message: 'Too many requests. Please try again later.' }, 429, createHeaders(origin));
  }
  const cookieConfig = buildCookieConfig(config);
  const currentUser = await authenticateOptional(request, env);
  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  const password = String(body.password || '');
  const username = String(body.username || body.name || '').trim();
  const name = String(body.name || body.username || '').trim();
  const requestedRole = String(body.role || 'user').trim().toLowerCase();

  if (!email || !password) {
    return buildResponse({ message: 'Email and password are required' }, 400, createHeaders(origin));
  }

  if (password.length < 12 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return buildResponse({ message: 'Password must be at least 12 characters and include lower/upper case, a number, and a special character' }, 400, createHeaders(origin));
  }

  const existingUser = await queryUserByEmail(env.KHUB_DB, email);
  if (existingUser) {
    return buildResponse({ message: 'Email already registered' }, 400, createHeaders(origin));
  }

  const role = ['admin', 'sub-admin', 'teacher', 'user'].includes(requestedRole) ? requestedRole : 'user';
  if ((role === 'admin' || role === 'sub-admin' || role === 'teacher') && (!currentUser || currentUser.role !== 'admin')) {
    return buildResponse({ message: 'Only admins can create privileged accounts' }, 403, createHeaders(origin));
  }

  const hashedPassword = await hashPassword(password, config.bcryptRounds);
  const now = new Date().toISOString();
  const user = {
    id: crypto.randomUUID(),
    username: username || email.split('@')[0],
    name: name || username || email.split('@')[0],
    email,
    passwordHash: hashedPassword,
    role,
    status: 'active',
    emailVerifiedAt: null,
    createdAt: now,
    updatedAt: now
  };

  await insertUser(env.KHUB_DB, user);

  const responsePayload = { user: sanitizeUser(user) };
  if (!currentUser) {
    const tokens = await issueTokens(env.KHUB_DB, user, request, config);
    const response = buildResponse({ ...responsePayload, accessToken: tokens.accessToken }, 201, createHeaders(origin));
    response.headers.append('Set-Cookie', createCookieHeader('refreshToken', tokens.refreshToken, parseExpiresIn(config.refreshTokenExpiresIn), cookieConfig));
    return response;
  }

  return buildResponse(responsePayload, 201, createHeaders(origin));
}

async function handleLogin(request, env, origin) {
  const config = getConfig(env);
  if (isRateLimited(request, config, 'AUTH_LOGIN_RATE_LIMIT')) {
    return buildResponse({ message: 'Too many requests. Please try again later.' }, 429, createHeaders(origin));
  }
  const cookieConfig = buildCookieConfig(config);
  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  const password = String(body.password || '');

  if (!email || !password) {
    return buildResponse({ message: 'Email and password are required' }, 400, createHeaders(origin));
  }

  const user = await queryUserByEmail(env.KHUB_DB, email);
  if (!user || user.status !== 'active') {
    return buildResponse({ message: 'Invalid credentials' }, 401, createHeaders(origin));
  }

  const passwordMatches = await comparePassword(password, user.passwordHash);
  if (!passwordMatches) {
    return buildResponse({ message: 'Invalid credentials' }, 401, createHeaders(origin));
  }

  const tokens = await issueTokens(env.KHUB_DB, user, request, config);
  const response = buildResponse({ accessToken: tokens.accessToken, user: sanitizeUser(user) }, 200, createHeaders(origin));
  response.headers.append('Set-Cookie', createCookieHeader('refreshToken', tokens.refreshToken, parseExpiresIn(config.refreshTokenExpiresIn), cookieConfig));
  return response;
}

async function handleRefresh(request, env, origin) {
  const config = getConfig(env);
  if (isRateLimited(request, config, 'AUTH_REFRESH_RATE_LIMIT')) {
    return buildResponse({ message: 'Too many requests. Please try again later.' }, 429, createHeaders(origin));
  }
  const cookieConfig = buildCookieConfig(config);
  const body = await request.json().catch(() => ({}));
  const refreshToken = body.refreshToken || getCookieValue(request, 'refreshToken');

  if (!refreshToken) {
    return buildResponse({ message: 'Refresh token required' }, 401, createHeaders(origin));
  }

  let decoded;
  try {
    decoded = await verifyJwtToken(refreshToken, config.jwtRefreshSecret);
  } catch (error) {
    return buildResponse({ message: 'Invalid or expired refresh token' }, 401, createHeaders(origin));
  }

  if (decoded.tokenUse !== 'refresh') {
    return buildResponse({ message: 'Invalid token type' }, 401, createHeaders(origin));
  }

  const session = await findRefreshSession(env.KHUB_DB, await hashToken(refreshToken));
  if (!session || session.revokedAt || new Date(session.expiresAt) <= new Date()) {
    return buildResponse({ message: 'Invalid or expired refresh token' }, 401, createHeaders(origin));
  }

  const user = await queryUserById(env.KHUB_DB, session.userId);
  if (!user || user.status !== 'active') {
    return buildResponse({ message: 'Invalid credentials' }, 401, createHeaders(origin));
  }

  await revokeRefreshSession(env.KHUB_DB, session.tokenHash);
  const tokens = await issueTokens(env.KHUB_DB, user, request, config);
  const response = buildResponse({ accessToken: tokens.accessToken, user: sanitizeUser(user) }, 200, createHeaders(origin));
  response.headers.append('Set-Cookie', createCookieHeader('refreshToken', tokens.refreshToken, parseExpiresIn(config.refreshTokenExpiresIn), cookieConfig));
  return response;
}

async function handleLogout(request, env, origin) {
  const config = getConfig(env);
  const cookieConfig = buildCookieConfig(config);
  const body = await request.json().catch(() => ({}));
  const refreshToken = body.refreshToken || getCookieValue(request, 'refreshToken');
  if (refreshToken) {
    await revokeRefreshSession(env.KHUB_DB, await hashToken(refreshToken));
  }

  const response = buildResponse({ success: true }, 200, createHeaders(origin));
  response.headers.append('Set-Cookie', clearCookieHeader('refreshToken', cookieConfig));
  return response;
}

async function handleValidate(request, env, origin) {
  const token = getBearerToken(request);
  if (!token) {
    return buildResponse({ message: 'Authorization required' }, 401, createHeaders(origin));
  }
 
  const config = getConfig(env);
  let decoded;
  try {
    decoded = await verifyJwtToken(token, config.jwtSecret);
  } catch (error) {
    return buildResponse({ message: 'Invalid or expired token' }, 401, createHeaders(origin));
  }
 
  if (decoded.tokenUse !== 'access') {
    return buildResponse({ message: 'Invalid token type' }, 401, createHeaders(origin));
  }
 
  const user = await queryUserById(env.KHUB_DB, decoded.sub);
  if (!user || user.status !== 'active') {
    return buildResponse({ message: 'Invalid credentials' }, 401, createHeaders(origin));
  }
 
  return buildResponse({ valid: true, user: sanitizeUser(user) }, 200, createHeaders(origin));
}
 
function isAuthorized(user, roles) {
  if (!user) return false;
  if (!roles || roles.length === 0) return true;
  return roles.includes(user.role);
}
 
async function handleApiCourses(request, env, origin, user) {
  const method = request.method;
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const courseId = segments[2];
 
  if (method === 'GET' && url.pathname === '/api/courses') {
    return buildResponse(await listCourses(env.KHUB_DB), 200, createHeaders(origin));
  }
 
  if (method === 'GET' && segments.length === 3 && courseId) {
    const course = await queryCourseById(env.KHUB_DB, courseId);
    if (!course) return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    return buildResponse(course, 200, createHeaders(origin));
  }
 
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
 
  if (method === 'POST' && url.pathname === '/api/courses') {
    if (!isAuthorized(user, ['admin', 'sub-admin', 'teacher'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const course = {
      id: crypto.randomUUID(),
      title: String(body.title || 'Untitled'),
      description: String(body.description || ''),
      price: Number(body.price || 0),
      author: user.email,
      parts: Number(body.parts || 1),
      cover: String(body.cover || ''),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await insertCourse(env.KHUB_DB, course);
    return buildResponse(course, 201, createHeaders(origin));
  }
 
  if (method === 'PUT' && courseId) {
    if (!isAuthorized(user, ['admin', 'sub-admin', 'teacher'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const updated = await updateCourse(env.KHUB_DB, courseId, body);
    if (!updated) return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    return buildResponse(updated, 200, createHeaders(origin));
  }
 
  if (method === 'DELETE' && courseId) {
    if (!isAuthorized(user, ['admin'])) {
      return buildResponse({ message: 'Only admin may delete' }, 403, createHeaders(origin));
    }
    await deleteCourse(env.KHUB_DB, courseId);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
 
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}
 
async function handleApiTeachers(request, env, origin, user) {
  const method = request.method;
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const teacherId = segments[2];
  
  if (method === 'GET' && url.pathname === '/api/teachers') {
    return buildResponse(await listTeachers(env.KHUB_DB), 200, createHeaders(origin));
  }
  
  if (method === 'GET' && segments.length === 3 && teacherId) {
    const teacher = await queryTeacherById(env.KHUB_DB, teacherId);
    if (!teacher) return buildResponse({ message: 'Teacher not found' }, 404, createHeaders(origin));
    return buildResponse(teacher, 200, createHeaders(origin));
  }
 
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
 
  if (method === 'POST' && url.pathname === '/api/teachers') {
    if (!isAuthorized(user, ['admin'])) {
      return buildResponse({ message: 'Only admin may create teacher accounts' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const teacher = {
      id: crypto.randomUUID(),
      name: String(body.name || body.username || ''),
      email: normalizeEmail(body.email),
      permitted: body.permitted !== undefined ? !!body.permitted : true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await insertTeacher(env.KHUB_DB, teacher);
    const existingUser = await queryUserByEmail(env.KHUB_DB, teacher.email);
    if (!existingUser) {
      const config = getConfig(env);
      const passwordHash = await hashPassword(String(body.password || 'teacherpass'), config.bcryptRounds);
      await insertUser(env.KHUB_DB, {
        id: crypto.randomUUID(),
        username: teacher.name || teacher.email.split('@')[0],
        name: teacher.name || teacher.email.split('@')[0],
        email: teacher.email,
        passwordHash,
        role: 'teacher',
        status: 'active',
        emailVerifiedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }
    return buildResponse(teacher, 201, createHeaders(origin));
  }
 
  if (method === 'PUT' && teacherId) {
    if (!isAuthorized(user, ['admin'])) {
      return buildResponse({ message: 'Only admin may update teacher accounts' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const updated = await updateTeacher(env.KHUB_DB, teacherId, body);
    if (!updated) return buildResponse({ message: 'Teacher not found' }, 404, createHeaders(origin));
    return buildResponse(updated, 200, createHeaders(origin));
  }
 
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}
 
async function handleApiNotifications(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  const notificationId = url.pathname.split('/').pop();
  if (request.method === 'GET' && url.pathname === '/api/notifications') {
    return buildResponse(await listNotifications(env.KHUB_DB), 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/notifications') {
    const body = await request.json().catch(() => ({}));
    const notification = {
      id: crypto.randomUUID(),
      type: String(body.type || 'message'),
      fromEmail: String(body.fromEmail || user.email),
      message: String(body.message || ''),
      handled: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await insertNotification(env.KHUB_DB, notification);
    return buildResponse(notification, 201, createHeaders(origin));
  }
  if (request.method === 'PUT' && notificationId) {
    const body = await request.json().catch(() => ({}));
    const updated = await updateNotification(env.KHUB_DB, notificationId, body);
    if (!updated) return buildResponse({ message: 'Notification not found' }, 404, createHeaders(origin));
    return buildResponse(updated, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}
 
async function handleApiSubscriptions(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const subscriptionId = segments[2];
  if (request.method === 'GET' && url.pathname === '/api/subscriptions') {
    return buildResponse(await listSubscriptions(env.KHUB_DB), 200, createHeaders(origin));
  }
  if (request.method === 'GET' && segments.length === 3 && subscriptionId) {
    const subscription = await querySubscriptionById(env.KHUB_DB, subscriptionId);
    if (!subscription) return buildResponse({ message: 'Subscription not found' }, 404, createHeaders(origin));
    return buildResponse(subscription, 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/subscriptions') {
    const body = await request.json().catch(() => ({}));
    const subscription = {
      id: crypto.randomUUID(),
      courseId: String(body.courseId || ''),
      userEmail: String(body.userEmail || user.email),
      paymentPlan: String(body.paymentPlan || 'full'),
      payments: body.paymentPlan === 'half' ? [{ amount: 'half', paid: true, at: new Date().toISOString() }, { amount: 'half', paid: false }] : [{ amount: 'full', paid: true, at: new Date().toISOString() }],
      active: body.paymentPlan !== 'half',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await insertSubscription(env.KHUB_DB, subscription);
    return buildResponse(subscription, 201, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname.endsWith('/pay')) {
    const subscription = await querySubscriptionById(env.KHUB_DB, subscriptionId);
    if (!subscription) return buildResponse({ message: 'Subscription not found' }, 404, createHeaders(origin));
    const payments = Array.isArray(subscription.payments) ? subscription.payments : deserializePayments(subscription.payments);
    const unpaid = payments.find((payment) => payment.paid === false);
    if (unpaid) {
      unpaid.paid = true;
      unpaid.at = new Date().toISOString();
    }
    const active = payments.every((payment) => payment.paid);
    const updated = await updateSubscription(env.KHUB_DB, subscriptionId, { payments, active });
    return buildResponse(updated, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}
 
async function handleApiUploads(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const uploadId = segments[2];
  if (request.method === 'GET' && url.pathname === '/api/uploads') {
    if (!isAuthorized(user, ['admin', 'sub-admin', 'teacher'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    return buildResponse(await listUploads(env.KHUB_DB), 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && url.pathname === '/api/uploads') {
    if (!isAuthorized(user, ['admin'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    await clearAllUploads(env.KHUB_DB);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && segments.length === 3 && uploadId) {
    if (!isAuthorized(user, ['admin', 'sub-admin'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    await deleteUpload(env.KHUB_DB, uploadId);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/uploads') {
    if (!isAuthorized(user, ['admin', 'sub-admin', 'teacher'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file === 'string') {
      return buildResponse({ message: 'File upload required' }, 400, createHeaders(origin));
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const dataUrl = `data:${file.type || 'application/octet-stream'};base64,${base64Encode(bytes)}`;
    const filename = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`;
    const upload = {
      id: crypto.randomUUID(),
      filename,
      originalName: file.name,
      contentType: file.type,
      url: dataUrl,
      createdAt: new Date().toISOString()
    };
    await insertUpload(env.KHUB_DB, upload);
    return buildResponse(upload, 201, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}
 
async function handleApiSeed(request, env, origin, user) {
  if (!user || !isAuthorized(user, ['admin'])) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const now = new Date().toISOString();
  const demoCourses = [
    { id: 'c1', title: 'Intro to Singapore', description: 'Free intro', price: 0, author: 'admin@example.com', parts: 4, cover: '', createdAt: now, updatedAt: now },
    { id: 'c2', title: 'Advanced Governance', description: 'Premium course', price: 100, author: 'teacher@example.com', parts: 8, cover: '', createdAt: now, updatedAt: now }
  ];
  const demoNotifications = [
    { id: 'n1', type: 'meeting', fromEmail: 'user1@gmail.com', message: 'Request private meeting with Teacher A', handled: false, createdAt: now, updatedAt: now }
  ];
  const demoTeachers = [
    { id: 't1', name: 'Teacher A', email: 'teacher.a@gmail.com', permitted: true, createdAt: now, updatedAt: now }
  ];
  await env.KHUB_DB.prepare('DELETE FROM courses').run();
  await env.KHUB_DB.prepare('DELETE FROM notifications').run();
  await env.KHUB_DB.prepare('DELETE FROM teachers').run();
  await env.KHUB_DB.prepare('DELETE FROM subscriptions').run();
  for (const course of demoCourses) await insertCourse(env.KHUB_DB, course);
  for (const notification of demoNotifications) await insertNotification(env.KHUB_DB, notification);
  for (const teacher of demoTeachers) await insertTeacher(env.KHUB_DB, teacher);
  return buildResponse({ ok: true }, 200, createHeaders(origin));
}
 
async function handlePasswordResetRequest(request, env, origin) {
  const config = getConfig(env);
  if (isRateLimited(request, config, 'AUTH_PASSWORD_RESET_RATE_LIMIT')) {
    return buildResponse({ message: 'Too many requests. Please try again later.' }, 429, createHeaders(origin));
  }
  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  const generic = { message: 'If an account exists, password reset instructions have been sent.' };
  if (!email) {
    return buildResponse(generic, 200, createHeaders(origin));
  }

  const user = await queryUserByEmail(env.KHUB_DB, email);
  if (!user) {
    return buildResponse(generic, 200, createHeaders(origin));
  }

  const token = generateRandomToken();
  await insertTokenRow(env.KHUB_DB, 'password_reset_tokens', {
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash: await hashToken(token),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60).toISOString(),
    usedAt: null,
    createdAt: new Date().toISOString()
  });

  return buildResponse(generic, 200, createHeaders(origin));
}

async function handlePasswordResetConfirm(request, env, origin) {
  const config = getConfig(env);
  if (isRateLimited(request, config, 'AUTH_PASSWORD_RESET_CONFIRM_RATE_LIMIT')) {
    return buildResponse({ message: 'Too many requests. Please try again later.' }, 429, createHeaders(origin));
  }
  const body = await request.json().catch(() => ({}));
  const token = String(body.token || '').trim();
  const password = String(body.password || '');
  if (!token || !password) {
    return buildResponse({ message: 'Token and password are required' }, 400, createHeaders(origin));
  }
  if (password.length < 12 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return buildResponse({ message: 'Password must be at least 12 characters and include lower/upper case, a number, and a special character' }, 400, createHeaders(origin));
  }

  const tokenHash = await hashToken(token);
  const row = await findTokenRow(env.KHUB_DB, 'password_reset_tokens', tokenHash);
  if (!row || row.usedAt || new Date(row.expiresAt) <= new Date()) {
    return buildResponse({ message: 'Invalid or expired reset token' }, 400, createHeaders(origin));
  }

  const user = await queryUserById(env.KHUB_DB, row.userId);
  if (!user) {
    return buildResponse({ message: 'Invalid or expired reset token' }, 400, createHeaders(origin));
  }

  const hashedPassword = await hashPassword(password, getConfig(env).bcryptRounds);
  await updateUserPassword(env.KHUB_DB, user.id, hashedPassword);
  await markTokenUsed(env.KHUB_DB, 'password_reset_tokens', tokenHash);
  await revokeUserRefreshSessions(env.KHUB_DB, user.id);

  return buildResponse({ message: 'Password reset successfully' }, 200, createHeaders(origin));
}

async function handleEmailVerificationResend(request, env, origin) {
  const config = getConfig(env);
  if (isRateLimited(request, config, 'AUTH_EMAIL_VERIFICATION_RATE_LIMIT')) {
    return buildResponse({ message: 'Too many requests. Please try again later.' }, 429, createHeaders(origin));
  }
  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  const generic = { message: 'If an account exists, verification instructions have been sent.' };
  if (!email) {
    return buildResponse(generic, 200, createHeaders(origin));
  }

  const user = await queryUserByEmail(env.KHUB_DB, email);
  if (!user || user.emailVerifiedAt) {
    return buildResponse(generic, 200, createHeaders(origin));
  }

  const token = generateRandomToken();
  await insertTokenRow(env.KHUB_DB, 'email_verification_tokens', {
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash: await hashToken(token),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
    usedAt: null,
    createdAt: new Date().toISOString()
  });

  return buildResponse(generic, 200, createHeaders(origin));
}

async function handleEmailVerificationConfirm(request, env, origin) {
  const config = getConfig(env);
  if (isRateLimited(request, config, 'AUTH_EMAIL_VERIFICATION_RATE_LIMIT')) {
    return buildResponse({ message: 'Too many requests. Please try again later.' }, 429, createHeaders(origin));
  }
  const body = await request.json().catch(() => ({}));
  const token = String(body.token || '').trim();
  if (!token) {
    return buildResponse({ message: 'Token is required' }, 400, createHeaders(origin));
  }

  const tokenHash = await hashToken(token);
  const row = await findTokenRow(env.KHUB_DB, 'email_verification_tokens', tokenHash);
  if (!row || row.usedAt || new Date(row.expiresAt) <= new Date()) {
    return buildResponse({ message: 'Invalid or expired verification token' }, 400, createHeaders(origin));
  }

  const user = await queryUserById(env.KHUB_DB, row.userId);
  if (!user) {
    return buildResponse({ message: 'Invalid or expired verification token' }, 400, createHeaders(origin));
  }

  await markUserEmailVerified(env.KHUB_DB, user.id);
  await markTokenUsed(env.KHUB_DB, 'email_verification_tokens', tokenHash);
  return buildResponse({ message: 'Email verified successfully' }, 200, createHeaders(origin));
}

async function proxyToLegacyBackend(request, env, origin) {
  const fallback = env.LEGACY_BACKEND_URL;
  if (!fallback) {
    return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
  }
  const incomingUrl = new URL(request.url);
  const targetUrl = new URL(fallback);
  targetUrl.pathname = incomingUrl.pathname;
  targetUrl.search = incomingUrl.search;

  const headers = new Headers(request.headers);
  headers.set('Host', targetUrl.host);

  const proxied = new Request(targetUrl.toString(), {
    method: request.method,
    headers,
    body: request.body,
    redirect: 'manual'
  });

  const response = await fetch(proxied);
  const responseHeaders = new Headers(response.headers);
  const forwarded = new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders
  });
  const corsHeaders = createHeaders(origin);
  corsHeaders.forEach((value, key) => forwarded.headers.set(key, value));
  return forwarded;
}

async function handleRequest(request, env) {
  const config = getConfig(env);
  const origin = getAllowedOrigin(request, config);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: createHeaders(origin) });
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');

  if (path === '/auth/register' && request.method === 'POST') {
    return handleRegister(request, env, origin);
  }
  if (path === '/auth/login' && request.method === 'POST') {
    return handleLogin(request, env, origin);
  }
  if (path === '/auth/refresh' && request.method === 'POST') {
    return handleRefresh(request, env, origin);
  }
  if (path === '/auth/logout' && request.method === 'POST') {
    return handleLogout(request, env, origin);
  }
  if (path === '/auth/validate' && (request.method === 'GET' || request.method === 'POST')) {
    return handleValidate(request, env, origin);
  }
  if (path === '/auth/password-reset/request' && request.method === 'POST') {
    return handlePasswordResetRequest(request, env, origin);
  }
  if (path === '/auth/password-reset/confirm' && request.method === 'POST') {
    return handlePasswordResetConfirm(request, env, origin);
  }
  if (path === '/auth/email-verification/resend' && request.method === 'POST') {
    return handleEmailVerificationResend(request, env, origin);
  }
  if (path === '/auth/email-verification/confirm' && request.method === 'POST') {
    return handleEmailVerificationConfirm(request, env, origin);
  }

  if (path.startsWith('/api/')) {
    const user = await authenticateOptional(request, env);
    if (path === '/api/courses' || path.startsWith('/api/courses/')) {
      return handleApiCourses(request, env, origin, user);
    }
    if (path === '/api/teachers' || path.startsWith('/api/teachers/')) {
      return handleApiTeachers(request, env, origin, user);
    }
    if (path === '/api/notifications' || path.startsWith('/api/notifications/')) {
      return handleApiNotifications(request, env, origin, user);
    }
    if (path === '/api/subscriptions' || path.startsWith('/api/subscriptions/')) {
      return handleApiSubscriptions(request, env, origin, user);
    }
    if (path === '/api/uploads' || path.startsWith('/api/uploads/')) {
      return handleApiUploads(request, env, origin, user);
    }
    if (path === '/api/seed') {
      return handleApiSeed(request, env, origin, user);
    }
    if (env.LEGACY_BACKEND_URL) {
      return proxyToLegacyBackend(request, env, origin);
    }
    return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
  }
 
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

export default {
  async fetch(request, env) {
    return handleRequest(request, env);
  }
};
