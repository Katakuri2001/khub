import bcrypt from 'bcryptjs';
import * as auth from './src/auth.js';
import { normalizeCourseMetadata, validateCourseMetadata } from './courseMetadata.js';

// Constants still referenced by local functions in this module
// (auth helpers were extracted to worker/src/auth.js but local copies remain).
const DEFAULT_ACCESS_EXPIRES_IN = '15m';
const DEFAULT_REFRESH_EXPIRES_IN = '7d';
const DEFAULT_BCRYPT_ROUNDS = 12;
const DEFAULT_COOKIE_PATH = '/';
const DEFAULT_COOKIE_SAME_SITE = 'None';
const DEFAULT_COOKIE_SECURE = 'true';
const DEFAULT_ALLOWED_METHODS = 'GET,POST,PUT,PATCH,DELETE,OPTIONS';
const DEFAULT_ALLOWED_HEADERS =
  'Content-Type,Authorization,X-Requested-With,X-Refresh-Token,Cookie';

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

async function recordRateLimit(db, request, action, count) {
  const key = getRateLimitKey(request, action);
  const now = new Date().toISOString();
  const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();

  // Drop expired windows
  await db.prepare('DELETE FROM rate_limits WHERE windowStart < ?').bind(windowStart).run();

  const row = await db.prepare('SELECT count FROM rate_limits WHERE key = ?').bind(key).first();
  const currentCount = row ? Number(row.count) : 0;
  const newCount = currentCount + 1;

  await db.prepare(
    'INSERT OR REPLACE INTO rate_limits (key, count, windowStart, updatedAt) VALUES (?, ?, ?, ?)'
  )
    .bind(key, newCount, now, now)
    .run();

  return newCount <= count;
}

function getRateLimit(request, config, action) {
  const count = parseNumber(config[action], 0);
  return { action, count };
}

async function isRateLimited(db, request, config, action) {
  const limit = getRateLimit(request, config, action);
  if (!limit.count) return false;
  return !(await recordRateLimit(db, request, limit.action, limit.count));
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

function getCorsOrigins(env) {
  return String(env.CORS_ORIGINS || env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function getConfig(env) {
  const config = {
    accessTokenExpiresIn: env.JWT_EXPIRES_IN || DEFAULT_ACCESS_EXPIRES_IN,
    refreshTokenExpiresIn: env.JWT_REFRESH_EXPIRES_IN || DEFAULT_REFRESH_EXPIRES_IN,
    jwtSecret: env.JWT_SECRET,
    jwtRefreshSecret: env.JWT_REFRESH_SECRET,
    frontendUrl: env.FRONTEND_URL || '',
    corsOrigins: getCorsOrigins(env),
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
    AUTH_EMAIL_VERIFICATION_RATE_LIMIT: parseNumber(env.AUTH_EMAIL_VERIFICATION_RATE_LIMIT, 5),
    SUPPORT_RATE_LIMIT: parseNumber(env.SUPPORT_RATE_LIMIT, 5)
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
    jti: crypto.randomUUID(),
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
  return db.prepare('SELECT * FROM users WHERE email = ? AND deletedAt IS NULL').bind(email).first();
}

async function queryUserById(db, id) {
  return db.prepare('SELECT * FROM users WHERE id = ? AND deletedAt IS NULL').bind(id).first();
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
  const published = row.published === undefined ? true : parseBoolean(row.published);
  const categoryId = row.categoryId ?? row.category_id ?? null;
  const instructorId = row.instructorId ?? row.instructor_id ?? null;
  const discountPrice = row.discountPrice ?? row.discount_price ?? null;
  const durationHours = Number(row.durationHours ?? row.duration_hours) || 0;
  const isFeatured = parseBoolean(row.isFeatured ?? row.is_featured);
  const metadata = normalizeCourseMetadata(row);
  return {
    ...row,
    price: Number(row.price) || 0,
    parts: Number(row.parts) || 1,
    ...metadata,
    learning_outcomes: metadata.learningOutcomes,
    target_learner: metadata.targetLearner,
    access_duration: metadata.accessDuration,
    refund_terms: metadata.refundTerms,
    categoryId,
    category_id: categoryId,
    category_name: row.category_name ?? row.categoryName ?? null,
    category_icon: row.category_icon ?? null,
    category: row.category_name ? { name: row.category_name, icon: row.category_icon || null } : null,
    instructorId,
    instructor_id: instructorId,
    instructor_name: row.instructor_name ?? null,
    discountPrice: discountPrice === null ? null : Number(discountPrice) || 0,
    discount_price: discountPrice === null ? null : Number(discountPrice) || 0,
    durationHours,
    duration_hours: durationHours,
    level: row.level || 'beginner',
    isFeatured,
    is_featured: isFeatured,
    contentComingSoon: parseBoolean(row.contentComingSoon ?? row.content_coming_soon),
    content_coming_soon: parseBoolean(row.contentComingSoon ?? row.content_coming_soon),
    lessonCount: Number(row.lessonCount ?? row.lesson_count) || 0,
    lesson_count: Number(row.lessonCount ?? row.lesson_count) || 0,
    published,
    status: published ? 'published' : 'draft',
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

async function insertNotification(db, notification) {
  await db.prepare(
    'INSERT INTO notifications (id, type, fromEmail, toEmail, toRole, message, handled, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(notification.id, notification.type, notification.fromEmail, notification.toEmail || null, notification.toRole || null, notification.message, notification.handled ? 1 : 0, notification.createdAt, notification.updatedAt)
    .run();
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
  const payments = deserializePayments(row.payments);
  const hasPendingPayment = payments.some((payment) => payment.status === 'pending');
  const hasRejectedPayment = payments.some((payment) => payment.status === 'rejected');
  const approvedPaymentCount = payments.filter((payment) =>
    payment.paid && (payment.status === 'approved' || (!payment.status && parseBoolean(row.active))),
  ).length;
  const active = parseBoolean(row.active);
  const status = hasPendingPayment
    ? 'payment_pending'
    : hasRejectedPayment
      ? 'payment_rejected'
      : active && row.paymentPlan === 'half' && approvedPaymentCount < 2
        ? 'partial_access'
        : active
          ? 'active'
          : 'payment_pending';
  return {
    ...row,
    payments,
    active,
    status,
    approvedPaymentCount,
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

const SOFT_DELETE_TABLES = new Set(['users', 'courses', 'teachers', 'lessons', 'news', 'reviews']);

function hasSoftDelete(table) {
  return SOFT_DELETE_TABLES.has(table);
}

async function queryAllRows(db, table, orderBy = 'createdAt DESC') {
  const where = hasSoftDelete(table) ? ' WHERE deletedAt IS NULL' : '';
  const result = await db.prepare(`SELECT * FROM ${table}${where} ORDER BY ${orderBy}`).all();
  return result?.results ?? result;
}

async function queryRowById(db, table, id) {
  const where = hasSoftDelete(table) ? ' AND deletedAt IS NULL' : '';
  return db.prepare(`SELECT * FROM ${table} WHERE id = ?${where}`).bind(id).first();
}

async function softDeleteRowById(db, table, id) {
  if (hasSoftDelete(table)) {
    await db.prepare(`UPDATE ${table} SET deletedAt = ?, updatedAt = ? WHERE id = ?`)
      .bind(new Date().toISOString(), new Date().toISOString(), id)
      .run();
    return;
  }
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
  const row = await db.prepare(
    `SELECT c.*, categories.name AS category_name, categories.icon AS category_icon,
            teachers.name AS instructor_name,
            (SELECT COUNT(*) FROM lessons WHERE lessons.courseId = c.id AND lessons.deletedAt IS NULL) AS lessonCount
       FROM courses c
       LEFT JOIN categories ON categories.id = c.categoryId
       LEFT JOIN teachers ON teachers.id = c.instructorId AND teachers.deletedAt IS NULL
      WHERE c.id = ? AND c.deletedAt IS NULL`
  ).bind(String(id)).first();
  return normalizeCourse(row);
}

function canPreviewCourse(user, course) {
  if (!user || !course) return false;
  const role = normalizeRole(user.role);
  return role === 'admin' || role === 'subadmin' ||
    (role === 'teacher' && String(course.author || '').toLowerCase() === String(user.email || '').toLowerCase());
}

async function isTeacherOfCourse(db, user, courseId) {
  if (!user) return false;
  const role = normalizeRole(user.role);
  if (role === 'admin' || role === 'subadmin') return true;
  if (role !== 'teacher') return false;
  const course = await queryCourseById(db, courseId);
  if (!course) return false;
  return String(course.author || '').toLowerCase() === String(user.email || '').toLowerCase()
    || (course.instructorId && String(course.instructorId) === String(user.id));
}

async function validateCourse(db, course, { requireReady = false } = {}) {
  if (!course.title || course.title.length > 180) return 'Course title is required and must be at most 180 characters.';
  if (String(course.description || '').length > 10000) return 'Course description must be at most 10,000 characters.';
  const metadataError = validateCourseMetadata(course);
  if (metadataError) return metadataError;
  if (!Number.isFinite(course.price) || course.price < 0) return 'Course price must be a non-negative number.';
  if (course.discountPrice !== null && (!Number.isFinite(course.discountPrice) || course.discountPrice < 0 || course.discountPrice > course.price)) {
    return 'Discount price must be non-negative and no greater than the course price.';
  }
  if (!Number.isFinite(course.durationHours) || course.durationHours < 0) return 'Course duration must be a non-negative number.';
  if (!['beginner', 'intermediate', 'advanced'].includes(String(course.level).toLowerCase())) return 'Choose a valid course level.';
  if (course.categoryId) {
    const category = await db.prepare('SELECT id FROM categories WHERE id = ?').bind(String(course.categoryId)).first();
    if (!category) return 'Selected category was not found.';
  }
  if (course.published && requireReady) {
    if (!String(course.description || '').trim()) return 'Add a course description before publishing.';
    if (!course.cover) return 'Add a course cover image before publishing.';
    if (!course.categoryId) return 'Assign a category before publishing.';
    const lessonCount = await db.prepare(
      'SELECT COUNT(*) AS total FROM lessons WHERE courseId = ? AND deletedAt IS NULL'
    ).bind(String(course.id || '')).first();
    if (!Number(lessonCount?.total) && !course.contentComingSoon) {
      return 'Add at least one lesson or mark the course content as coming soon before publishing.';
    }
  }
  return '';
}

async function queryTeacherById(db, id) {
  return normalizeTeacher(await queryRowById(db, 'teachers', id));
}

async function queryTeacherByEmail(db, email) {
  const row = await db.prepare('SELECT * FROM teachers WHERE email = ? AND deletedAt IS NULL LIMIT 1').bind(email).first();
  return normalizeTeacher(row);
}

async function querySubscriptionById(db, id) {
  return normalizeSubscription(await queryRowById(db, 'subscriptions', id));
}

async function queryUploadByFilename(db, filename) {
  return db.prepare('SELECT * FROM uploads WHERE filename = ? OR id = ?').bind(filename, filename).first();
}

async function listCourses(db, user) {
  const role = normalizeRole(user?.role);
  const query = `SELECT c.*, categories.name AS category_name, categories.icon AS category_icon,
                        teachers.name AS instructor_name,
                        (SELECT COUNT(*) FROM lessons WHERE lessons.courseId = c.id AND lessons.deletedAt IS NULL) AS lessonCount
                   FROM courses c
                   LEFT JOIN categories ON categories.id = c.categoryId
                   LEFT JOIN teachers ON teachers.id = c.instructorId AND teachers.deletedAt IS NULL`;
  let result;
  if (role === 'admin' || role === 'subadmin') {
    result = await db.prepare(`${query} WHERE c.deletedAt IS NULL ORDER BY c.createdAt DESC`).all();
  } else if (role === 'teacher') {
    result = await db.prepare(
      `${query} WHERE c.deletedAt IS NULL AND lower(c.author) = lower(?) ORDER BY c.createdAt DESC`
    ).bind(user.email).all();
  } else {
    result = await db.prepare(
      `${query} WHERE c.deletedAt IS NULL AND c.published = 1 ORDER BY c.createdAt DESC`
    ).all();
  }
  return (result.results || []).map(normalizeCourse);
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
    `INSERT INTO courses
      (id, title, description, price, author, parts, cover, categoryId, instructorId,
       discountPrice, durationHours, level, isFeatured, published, contentComingSoon,
       learningOutcomes, prerequisites, targetLearner, accessDuration, refundTerms, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      course.id,
      course.title,
      course.description,
      course.price,
      course.author,
      course.parts,
      course.cover,
      course.categoryId || null,
      course.instructorId || null,
      course.discountPrice ?? null,
      Number(course.durationHours) || 0,
      course.level || 'beginner',
      course.isFeatured ? 1 : 0,
      course.published === undefined ? 1 : course.published ? 1 : 0,
      course.contentComingSoon ? 1 : 0,
      course.learningOutcomes,
      course.prerequisites,
      course.targetLearner,
      course.accessDuration,
      course.refundTerms,
      course.createdAt,
      course.updatedAt,
    )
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
    discountPrice: patch.discountPrice !== undefined ? patch.discountPrice : existing.discountPrice,
    durationHours: patch.durationHours !== undefined ? Number(patch.durationHours) : existing.durationHours,
    isFeatured: patch.isFeatured !== undefined ? parseBoolean(patch.isFeatured) : existing.isFeatured,
    published: patch.published !== undefined ? parseBoolean(patch.published) : existing.published,
    contentComingSoon: patch.contentComingSoon !== undefined ? parseBoolean(patch.contentComingSoon) : existing.contentComingSoon,
    updatedAt: new Date().toISOString()
  };
  await db.prepare(
    `UPDATE courses
        SET title = ?, description = ?, price = ?, author = ?, parts = ?, cover = ?,
            categoryId = ?, instructorId = ?, discountPrice = ?, durationHours = ?,
            level = ?, isFeatured = ?, published = ?, contentComingSoon = ?,
            learningOutcomes = ?, prerequisites = ?, targetLearner = ?, accessDuration = ?,
            refundTerms = ?, updatedAt = ?
      WHERE id = ?`
  )
    .bind(
      updated.title,
      updated.description,
      updated.price,
      updated.author,
      updated.parts,
      updated.cover,
      updated.categoryId || null,
      updated.instructorId || null,
      updated.discountPrice ?? null,
      updated.durationHours,
      updated.level,
      updated.isFeatured ? 1 : 0,
      updated.published ? 1 : 0,
      updated.contentComingSoon ? 1 : 0,
      updated.learningOutcomes,
      updated.prerequisites,
      updated.targetLearner,
      updated.accessDuration,
      updated.refundTerms,
      updated.updatedAt,
      id,
    )
    .run();
  return normalizeCourse(updated);
}

async function deleteCourse(db, id) {
  await softDeleteRowById(db, 'courses', id);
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

async function deleteR2Object(env, upload) {
  if (!env.KHUB_UPLOADS || !upload || typeof upload.url !== 'string' || !upload.url.includes('/r2/')) {
    return;
  }
  const key = upload.url.split('/r2/')[1];
  if (key) {
    await env.KHUB_UPLOADS.delete(key);
  }
}

async function handleR2Get(request, env, origin) {
  if (!env.KHUB_UPLOADS) {
    return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
  }
  const user = await auth.authenticateOptional(request, env);
  const url = new URL(request.url);
  const key = decodeURIComponent(url.pathname.replace(/^\/r2\//, ''));
  const object = await env.KHUB_UPLOADS.get(key);
  if (!object) {
    return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
  }

  // Determine what this media belongs to and enforce access control.
  const upload = await queryUploadByFilename(env.KHUB_DB, key);

  if (upload) {
    // Is this key referenced as lesson media (video or PDF)?
    const lessonRows = await env.KHUB_DB.prepare(
      `SELECT courseId FROM lessons
       WHERE (INSTR(videoUrl, ?) > 0 OR INSTR(pdfUrl, ?) > 0 OR pdfKey = ?)
       AND deletedAt IS NULL`
    ).bind(key, key, key).all();

    if (lessonRows.results && lessonRows.results.length > 0) {
      // Lesson media: require enrollment or staff access.
      const courseId = lessonRows.results[0].courseId;
      if (!user) {
        return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
      }
      const role = auth.normalizeRole(user.role);
      if (!(role === 'admin' || role === 'subadmin')) {
        const access = await getAccessLevel(env.KHUB_DB, user, courseId);
        if (access.level === 'anonymous' || access.level === 'free') {
          return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
        }
      }
    } else {
      // Not lesson media. Is it a course cover (public)?
      const courseRows = await env.KHUB_DB.prepare(
        `SELECT id FROM courses WHERE INSTR(cover, ?) > 0 AND deletedAt IS NULL`
      ).bind(key).all();

      if (!(courseRows.results && courseRows.results.length > 0)) {
        // Not a course cover either: other uploads (payment proofs, etc.) require staff.
        if (!user) {
          return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
        }
        const role = auth.normalizeRole(user.role);
        if (role !== 'admin' && role !== 'subadmin') {
          return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
        }
      }
    }
  } else {
    // Key not in the uploads table at all: require authentication as a safety measure.
    if (!user) {
      return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
    }
  }

  const headers = new Headers();
  headers.set('Content-Type', object.httpMetadata?.contentType || 'application/octet-stream');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('Access-Control-Allow-Origin', origin);
  return new Response(object.body, { status: 200, headers });
}

function normalizeRole(role) {
  return String(role || 'user').toLowerCase() === 'sub-admin' ? 'subadmin' : String(role || 'user').toLowerCase();
}

function normalizeLesson(row) {
  if (!row) return null;
  const courseId = row.courseId ?? row.course_id;
  return {
    ...row,
    courseId,
    course_id: courseId,
    isFree: parseBoolean(row.isFree ?? row.is_free),
    is_free: parseBoolean(row.isFree ?? row.is_free),
    videoUrl: row.videoUrl ?? row.video_url ?? null,
    video_url: row.videoUrl ?? row.video_url ?? null,
    pdfKey: row.pdfKey ?? row.pdf_key ?? null,
    pdfUrl: row.pdfUrl ?? row.pdf_url ?? null,
    pdfSize: Number(row.pdfSize ?? row.pdf_size) || 0,
    orderIndex: Number(row.orderIndex ?? row.order_index) || 0,
    order_index: Number(row.orderIndex ?? row.order_index) || 0,
    createdAt: row.createdAt ?? row.created_at
  };
}

function safeParseJsonArray(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeBundle(row) {
  if (!row) return null;
  const courseIds = safeParseJsonArray(row.course_ids || row.courseIds);
  const discountPercent = Number(row.discount_percent ?? row.discountPercent) || 0;
  const isActive = row.is_active === undefined && row.isActive === undefined
    ? true
    : parseBoolean(row.is_active ?? row.isActive);
  return {
    ...row,
    courseIds,
    course_ids: courseIds,
    discountPercent,
    discount_percent: discountPercent,
    isActive,
    createdAt: row.created_at || row.createdAt
  };
}

async function resolveLegacyCourseId(db, courseId) {
  const target = String(courseId);
  try {
    const direct = await db.prepare('SELECT CAST(id AS TEXT) AS id FROM legacy_courses WHERE CAST(id AS TEXT) = ?').bind(target).first();
    if (direct) return direct.id;
    const course = await db.prepare('SELECT title FROM courses WHERE id = ?').bind(target).first();
    if (course && course.title) {
      const legacy = await db.prepare('SELECT CAST(id AS TEXT) AS id FROM legacy_courses WHERE title = ? LIMIT 1').bind(course.title).first();
      if (legacy) return legacy.id;
    }
  } catch {
    return null;
  }
  return null;
}

async function listLessonsByCourse(db, courseId) {
  const target = String(courseId);
  const candidates = new Set([target]);
  try {
    const legacyId = await resolveLegacyCourseId(db, target);
    if (legacyId != null) candidates.add(String(legacyId));
  } catch {
    /* fall back to the bare id */
  }
  let rows = { results: [] };
  for (const candidate of candidates) {
    rows = await db.prepare('SELECT * FROM lessons WHERE CAST(courseId AS TEXT) = ? AND deletedAt IS NULL ORDER BY orderIndex ASC').bind(candidate).all();
    if (rows.results && rows.results.length > 0) break;
  }
  return (rows.results || []).map(normalizeLesson);
}

function stripLockedMedia(lesson) {
  return { ...lesson, videoUrl: null, video_url: null, pdfKey: null, pdfUrl: null, pdf_key: null, pdf_url: null, locked: true };
}

async function getAccessLevel(db, user, courseId) {
  if (!user) return { level: 'anonymous' };
  const role = normalizeRole(user.role);
  if (role === 'admin' || role === 'subadmin') return { level: 'full' };
  const course = await queryCourseById(db, courseId);
  if (course && String(course.author).toLowerCase() === String(user.email).toLowerCase()) return { level: 'full' };
  const subRow = await db.prepare('SELECT * FROM subscriptions WHERE userEmail = ? AND courseId = ? ORDER BY createdAt DESC LIMIT 1')
    .bind(user.email, String(courseId))
    .first();
  if (!subRow) return { level: 'free' };
  const sub = normalizeSubscription(subRow);

  // Expired subscriptions are treated as no access
  if (sub.expiresAt && new Date(sub.expiresAt) <= new Date()) {
    return { level: 'free', subscription: sub };
  }

  if (sub.paymentPlan === 'half') {
    const payments = Array.isArray(sub.payments) ? sub.payments : [];
    const paidCount = payments.filter((payment) =>
      payment.paid && payment.status !== 'pending' && payment.status !== 'rejected',
    ).length;
    if (paidCount >= 2) return { level: 'full', subscription: sub };
    if (paidCount >= 1 || (sub.active && payments.length === 0)) return { level: 'half', subscription: sub };
    return { level: 'free', subscription: sub };
  }
  if (sub.active) return { level: 'full', subscription: sub };
  return { level: 'free', subscription: sub };
}

function applyLessonGating(lessons, access) {
  const total = lessons.length;
  if (access.level === 'full') {
    return lessons.map((l) => ({ ...l, locked: false }));
  }
  if (access.level === 'half') {
    const visibleCount = Math.ceil(total / 2);
    return lessons.map((lesson, index) => (index < visibleCount ? { ...lesson, locked: false } : stripLockedMedia(lesson)));
  }
  return lessons.map((lesson) => (parseBoolean(lesson.is_free) ? { ...lesson, locked: false } : stripLockedMedia(lesson)));
}

function normalizeReview(row) {
  if (!row) return null;
  return {
    ...row,
    courseId: row.courseId ?? row.course_id,
    userId: row.userId ?? row.user_id,
    userEmail: row.userEmail ?? row.user_email,
    rating: Number(row.rating) || 0,
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at
  };
}

async function listReviews(db, courseId = null) {
  const rows = courseId != null
    ? await db.prepare('SELECT * FROM reviews WHERE deletedAt IS NULL AND courseId = ? ORDER BY createdAt DESC').bind(String(courseId)).all()
    : await db.prepare('SELECT * FROM reviews WHERE deletedAt IS NULL ORDER BY createdAt DESC').all();
  return rows.results.map(normalizeReview);
}

async function queryReviewById(db, id) {
  return normalizeReview(await queryRowById(db, 'reviews', id));
}

async function insertReview(db, review) {
  await db.prepare(
    'INSERT INTO reviews (id, courseId, userId, userEmail, username, rating, comment, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(review.id, review.courseId, review.userId, review.userEmail, review.username, review.rating, review.comment, review.createdAt, review.updatedAt)
    .run();
}

async function updateReviewRow(db, id, patch) {
  const existing = await queryReviewById(db, id);
  if (!existing) return null;
  const updated = {
    ...existing,
    rating: patch.rating !== undefined ? Number(patch.rating) : existing.rating,
    comment: patch.comment !== undefined ? String(patch.comment) : existing.comment,
    updatedAt: new Date().toISOString()
  };
  await db.prepare('UPDATE reviews SET rating = ?, comment = ?, updatedAt = ? WHERE id = ?')
    .bind(updated.rating, updated.comment, updated.updatedAt, id)
    .run();
  return updated;
}

async function getCourseRatingStats(db, courseId) {
  const rows = await db.prepare('SELECT rating, COUNT(*) AS total FROM reviews WHERE deletedAt IS NULL AND courseId = ? GROUP BY rating')
    .bind(String(courseId))
    .all();
  let totalReviews = 0;
  let sum = 0;
  const buckets = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of rows.results) {
    const count = Number(row.total) || 0;
    const stars = Math.min(5, Math.max(1, Math.round(Number(row.rating) || 0)));
    buckets[stars] += count;
    totalReviews += count;
    sum += stars * count;
  }
  return {
    averageRating: totalReviews ? sum / totalReviews : 0,
    totalReviews,
    fiveStar: buckets[5],
    fourStar: buckets[4],
    threeStar: buckets[3],
    twoStar: buckets[2],
    oneStar: buckets[1]
  };
}

async function listPopularCourses(db, limit = 6) {
  const rows = await db.prepare(
    `SELECT c.id, c.title, c.description, c.price, c.cover, c.author,
            AVG(r.rating) AS averageRating,
            COUNT(r.id) AS reviewCount
       FROM courses c
       JOIN reviews r ON r.courseId = c.id AND r.deletedAt IS NULL
      WHERE c.deletedAt IS NULL AND c.published = 1
      GROUP BY c.id
      ORDER BY averageRating DESC, reviewCount DESC
      LIMIT ?`
  ).bind(limit).all();
  if (rows.results.length > 0) {
    return rows.results.map((row) => ({ ...normalizeCourse(row), averageRating: Number(row.averageRating) || 0, reviewCount: Number(row.reviewCount) || 0 }));
  }
  const fallback = await db.prepare(
    `SELECT c.id, c.title, c.description, c.price, c.cover, c.author,
            COUNT(s.id) AS subscribers
       FROM courses c
       LEFT JOIN subscriptions s ON s.courseId = c.id AND s.active = 1
      WHERE c.deletedAt IS NULL AND c.published = 1
      GROUP BY c.id
      ORDER BY subscribers DESC
      LIMIT ?`
  ).bind(limit).all();
  return fallback.results.map((row) => ({ ...normalizeCourse(row), averageRating: 0, reviewCount: 0 }));
}

async function upsertLessonProgress(db, entry) {
  const existing = await db.prepare('SELECT id FROM lesson_progress WHERE userId = ? AND lessonId = ?').bind(entry.userId, entry.lessonId).first();
  if (existing) {
    await db.prepare(
      'UPDATE lesson_progress SET completedAt = ?, courseId = ?, positionSeconds = ?, durationSeconds = ?, updatedAt = ? WHERE id = ?'
    ).bind(entry.completedAt, entry.courseId, entry.positionSeconds || 0, entry.durationSeconds || 0, entry.completedAt, existing.id).run();
    return { ...entry, id: existing.id };
  }
  const id = crypto.randomUUID();
  await db.prepare(
    'INSERT INTO lesson_progress (id, userId, courseId, lessonId, completedAt, positionSeconds, durationSeconds, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(id, entry.userId, entry.courseId, entry.lessonId, entry.completedAt, entry.positionSeconds || 0, entry.durationSeconds || 0, entry.completedAt)
    .run();
  return { ...entry, id };
}

async function listProgressForUser(db, userId, courseId = null) {
  const rows = courseId != null
    ? await db.prepare(
      'SELECT lp.*, l.title AS lessonTitle, c.title AS courseTitle FROM lesson_progress lp LEFT JOIN lessons l ON l.id = lp.lessonId AND l.deletedAt IS NULL LEFT JOIN courses c ON c.id = lp.courseId AND c.deletedAt IS NULL WHERE lp.userId = ? AND lp.courseId = ? ORDER BY lp.completedAt DESC',
    ).bind(userId, String(courseId)).all()
    : await db.prepare(
      'SELECT lp.*, l.title AS lessonTitle, c.title AS courseTitle FROM lesson_progress lp LEFT JOIN lessons l ON l.id = lp.lessonId AND l.deletedAt IS NULL LEFT JOIN courses c ON c.id = lp.courseId AND c.deletedAt IS NULL WHERE lp.userId = ? ORDER BY lp.completedAt DESC',
    ).bind(userId).all();
  return rows.results;
}

async function insertLesson(db, lesson) {
  const legacyId = await resolveLegacyCourseId(db, lesson.courseId);
  const targetId = legacyId != null ? String(legacyId) : String(lesson.courseId);
  await db.prepare(
    'INSERT INTO lessons (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(lesson.id, targetId, lesson.title, lesson.description, lesson.isFree ? 1 : 0, lesson.videoUrl || null, lesson.pdfKey || null, lesson.pdfUrl || null, lesson.pdfSize || 0, lesson.orderIndex || 0, lesson.createdAt)
    .run();
}

async function deleteLessonById(db, id) {
  await db.prepare('UPDATE lessons SET deletedAt = ? WHERE id = ?').bind(new Date().toISOString(), id).run();
}

async function getSetting(db, key) {
  try {
    const row = await db.prepare('SELECT * FROM system_settings WHERE key = ?').bind(key).first();
    if (row) return { key: row.key, value: row.value, updatedAt: row.created_at };
  } catch {
    /* system_settings table unavailable */
  }
  return db.prepare('SELECT * FROM settings WHERE key = ?').bind(key).first();
}

async function setSetting(db, key, value) {
  const now = new Date().toISOString();
  try {
    await db.prepare('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)').bind(key, value).run();
  } catch {
    /* system_settings table unavailable */
  }
  await db.prepare('INSERT INTO settings (key, value, updatedAt) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt')
    .bind(key, value, now)
    .run();
}

async function listSettings(db) {
  const rows = await db.prepare('SELECT * FROM settings').all();
  return rows.results;
}

async function listCategories(db) {
  return (await db.prepare('SELECT * FROM categories ORDER BY id ASC').all()).results;
}

async function insertCategory(db, category) {
  await db.prepare('INSERT INTO categories (id, name, icon, createdAt) VALUES (?, ?, ?, ?)')
    .bind(category.id || crypto.randomUUID(), category.name, category.icon || null, category.createdAt || new Date().toISOString())
    .run();
}

async function listBundles(db) {
  const rows = await db.prepare('SELECT * FROM bundles ORDER BY createdAt DESC').all();
  return rows.results.map(normalizeBundle);
}

async function insertBundle(db, bundle) {
  await db.prepare('INSERT INTO bundles (id, title, courseIds, discountPercent, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(bundle.id, bundle.title, JSON.stringify(bundle.courseIds || []), bundle.discountPercent || 0, bundle.createdAt, bundle.updatedAt || bundle.createdAt)
    .run();
}

async function listNews(db) {
  const rows = await db.prepare('SELECT id, title, body, authorName, visible, createdAt, updatedAt FROM news WHERE deletedAt IS NULL ORDER BY createdAt DESC').all();
  return rows.results.map((row) => ({
    ...row,
    author_name: row.authorName,
    created_at: row.createdAt,
    updatedAt: row.updatedAt || row.createdAt
  }));
}

async function insertNews(db, item) {
  await db.prepare('INSERT INTO news (id, title, body, authorName, visible, deletedAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)')
    .bind(item.id || crypto.randomUUID(), item.title, item.body || null, item.authorName || null, item.visible !== false ? 1 : 0, item.createdAt || new Date().toISOString(), item.updatedAt || item.createdAt || new Date().toISOString())
    .run();
}

async function deleteNewsById(db, id) {
  await db.prepare('UPDATE news SET deletedAt = ? WHERE id = ?').bind(new Date().toISOString(), id).run();
}

async function listBlogPosts(db) {
  const rows = await db.prepare('SELECT id, title, excerpt, authorName, tags, cover, createdAt FROM blog ORDER BY createdAt DESC').all();
  return rows.results.map((row) => ({ ...row, author_name: row.authorName, created_at: row.createdAt }));
}

async function getBlogPost(db, id) {
  const row = await db.prepare(
    'SELECT id, title, excerpt, content, authorName, tags, cover, createdAt FROM blog WHERE id = ?'
  ).bind(id).first();
  return row ? { ...row, author_name: row.authorName, created_at: row.createdAt } : null;
}

async function countRows(db, table, where = '', params = []) {
  const sql = `SELECT COUNT(*) AS total FROM ${table}${where ? ` WHERE ${where}` : ''}`;
  const row = await db.prepare(sql).bind(...params).first();
  return Number(row?.total || 0);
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
  const accessToken = await createJwtToken(auth.buildJwtPayload(user, 'access', config.accessTokenExpiresIn), config.jwtSecret);
  const refreshToken = await createJwtToken(auth.buildJwtPayload(user, 'refresh', config.refreshTokenExpiresIn), config.jwtRefreshSecret);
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
  if (await isRateLimited(env.KHUB_DB, request, config, 'AUTH_REGISTER_RATE_LIMIT')) {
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
  if (await isRateLimited(env.KHUB_DB, request, config, 'AUTH_LOGIN_RATE_LIMIT')) {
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
  if (await isRateLimited(env.KHUB_DB, request, config, 'AUTH_REFRESH_RATE_LIMIT')) {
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
  } catch {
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
  } catch {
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
  return roles.some((role) => normalizeRole(user.role) === normalizeRole(role));
}

async function handleApiStats(request, env, origin, user) {
  if (!user || !isAuthorized(user, ['admin', 'subadmin'])) {
    const [students, courses, teachers, activeSubscriptions] = await Promise.all([
      countRows(env.KHUB_DB, 'users', "role = 'user' AND deletedAt IS NULL"),
      countRows(env.KHUB_DB, 'courses'),
      countRows(env.KHUB_DB, 'teachers'),
      countRows(env.KHUB_DB, 'subscriptions', 'active = 1')
    ]);
    return buildResponse({ students, courses, teachers, activeSubscriptions }, 200, createHeaders(origin));
  }
  const [students, courses, teachers, activeSubscriptions, subscriptions, revenueRows] = await Promise.all([
    countRows(env.KHUB_DB, 'users', "role = 'user' AND deletedAt IS NULL"),
    countRows(env.KHUB_DB, 'courses'),
    countRows(env.KHUB_DB, 'teachers'),
    countRows(env.KHUB_DB, 'subscriptions', 'active = 1'),
    countRows(env.KHUB_DB, 'subscriptions'),
    env.KHUB_DB.prepare('SELECT COALESCE(SUM(c.price), 0) AS total FROM subscriptions s JOIN courses c ON s.courseId = c.id WHERE s.active = 1').first()
  ]);
  const revenue = Number(revenueRows?.total || 0);
  const recentSubs = await env.KHUB_DB.prepare('SELECT * FROM subscriptions ORDER BY createdAt DESC LIMIT 5').all();
  const breakdownRows = await env.KHUB_DB.prepare(
    `SELECT c.id, c.title, c.price,
            COUNT(s.id) AS totalSubscribers,
            SUM(CASE WHEN s.active = 1 THEN 1 ELSE 0 END) AS activeSubscribers
       FROM courses c
       LEFT JOIN subscriptions s ON s.courseId = c.id
      WHERE c.deletedAt IS NULL
      GROUP BY c.id
      ORDER BY totalSubscribers DESC`
  ).all();
  const courseBreakdown = (breakdownRows.results || []).map((row) => ({
    id: row.id,
    title: row.title,
    price: Number(row.price) || 0,
    totalSubscribers: Number(row.totalSubscribers) || 0,
    activeSubscribers: Number(row.activeSubscribers) || 0,
    conversionRate: subscriptions ? Math.round(((Number(row.totalSubscribers) || 0) / subscriptions) * 100) : 0
  }));
  return buildResponse({ students, courses, teachers, activeSubscriptions, subscriptions, revenue, courseBreakdown, recentSubscriptions: recentSubs.results }, 200, createHeaders(origin));
}

async function handleApiNews(request, env, origin, user) {
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const newsId = segments[2];
  if (request.method === 'GET' && url.pathname === '/api/news') {
    return buildResponse(await listNews(env.KHUB_DB), 200, createHeaders(origin));
  }
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/news') {
    if (!isAuthorized(user, ['admin', 'subadmin'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const now = new Date().toISOString();
    const item = { id: crypto.randomUUID(), title: String(body.title || 'Untitled'), body: String(body.body || ''), authorName: user.email, createdAt: now, updatedAt: now };
    await insertNews(env.KHUB_DB, item);
    return buildResponse(item, 201, createHeaders(origin));
  }
  if (request.method === 'DELETE' && newsId) {
    if (!isAuthorized(user, ['admin'])) {
      return buildResponse({ message: 'Only admin may delete news' }, 403, createHeaders(origin));
    }
    await deleteNewsById(env.KHUB_DB, newsId);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiCategories(request, env, origin, user) {
  const method = request.method;
  if (method === 'GET' && request.url.endsWith('/api/categories')) {
    return buildResponse(await listCategories(env.KHUB_DB), 200, createHeaders(origin));
  }
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  if (method === 'POST' && request.url.endsWith('/api/categories')) {
    if (!isAuthorized(user, ['admin', 'subadmin', 'teacher'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const category = { id: crypto.randomUUID(), name: String(body.name || 'Uncategorized'), icon: String(body.icon || ''), createdAt: new Date().toISOString() };
    await insertCategory(env.KHUB_DB, category);
    return buildResponse(category, 201, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiBundles(request, env, origin, user) {
  const method = request.method;
  if (method === 'GET' && request.url.endsWith('/api/bundles')) {
    return buildResponse(await listBundles(env.KHUB_DB), 200, createHeaders(origin));
  }
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  if (method === 'POST' && request.url.endsWith('/api/bundles')) {
    if (!isAuthorized(user, ['admin', 'subadmin'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const now = new Date().toISOString();
    const bundle = { id: crypto.randomUUID(), title: String(body.title || 'Bundle'), courseIds: Array.isArray(body.course_ids) ? body.course_ids : [], discountPercent: Number(body.discount_percent || body.discountPercent || 0), createdAt: now, updatedAt: now };
    await insertBundle(env.KHUB_DB, bundle);
    return buildResponse({ ...bundle, course_ids: bundle.courseIds }, 201, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiSettings(request, env, origin, user) {
  const url = new URL(request.url);
  const segment = url.pathname.replace(/\/+$/, '');
  const key = segment.split('/').pop();
  if (request.method === 'GET') {
    if (segment === '/api/settings') {
      return buildResponse(await listSettings(env.KHUB_DB), 200, createHeaders(origin));
    }
    if (key) {
      const row = await getSetting(env.KHUB_DB, key);
      return buildResponse(row || { key, value: null }, 200, createHeaders(origin));
    }
  }
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  if (request.method === 'POST' && key) {
    if (!isAuthorized(user, ['admin', 'subadmin'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const value = String(body.value ?? '');
    await setSetting(env.KHUB_DB, key, value);
    return buildResponse({ key, value }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiSupport(request, env, origin, user) {
  const method = request.method;
  if (method === 'GET' && request.url.endsWith('/api/support')) {
    if (!user || !isAuthorized(user, ['admin', 'subadmin'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    return buildResponse((await listNotifications(env.KHUB_DB)).filter((n) => n.type === 'support'), 200, createHeaders(origin));
  }
  if (method === 'POST' && request.url.endsWith('/api/support')) {
    const config = getConfig(env);
    if (await isRateLimited(env.KHUB_DB, request, config, 'SUPPORT_RATE_LIMIT')) {
      return buildResponse({ message: 'Too many requests. Please try again later.' }, 429, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || '');
    const email = normalizeEmail(body.email || '');
    const message = String(body.message || '');
    if (!name || !email || !message) {
      return buildResponse({ message: 'Name, email, and message are required' }, 400, createHeaders(origin));
    }
    if (name.length > 100 || message.length > 2000) {
      return buildResponse({ message: 'Name must be at most 100 characters and message at most 2000 characters' }, 400, createHeaders(origin));
    }
    const now = new Date().toISOString();
    const notification = {
      id: crypto.randomUUID(),
      type: 'support',
      fromEmail: email,
      toEmail: '',
      toRole: 'admin',
      message: JSON.stringify({ name, email, message }),
      handled: false,
      createdAt: now,
      updatedAt: now
    };
    await insertNotification(env.KHUB_DB, notification);
    return buildResponse({ reference: notification.id }, 201, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiLessons(request, env, origin, user) {
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  if (request.method === 'GET' && segments.length === 4 && segments[1] === 'courses' && (segments[3] === 'lessons' || segments[3] === 'videos')) {
    const course = await queryCourseById(env.KHUB_DB, segments[2]);
    if (!course || (!course.published && !canPreviewCourse(user, course))) {
      return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    }
    const lessons = await listLessonsByCourse(env.KHUB_DB, segments[2]);
    const access = await getAccessLevel(env.KHUB_DB, user, segments[2]);
    return buildResponse({ lessons: applyLessonGating(lessons, access), accessLevel: access.level }, 200, createHeaders(origin));
  }
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  if (request.method === 'POST' && segments.length === 4 && segments[1] === 'courses' && segments[3] === 'lessons') {
    if (!isAuthorized(user, ['admin', 'subadmin', 'teacher'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    if (normalizeRole(user.role) === 'teacher') {
      const targetCourse = await queryCourseById(env.KHUB_DB, segments[2]);
      if (!targetCourse || String(targetCourse.author).toLowerCase() !== String(user.email).toLowerCase()) {
        return buildResponse({ message: 'You can only add lessons to your own courses' }, 403, createHeaders(origin));
      }
    }
    const body = await request.json().catch(() => ({}));
    const now = new Date().toISOString();
    const lesson = {
      id: Date.now(),
      courseId: segments[2],
      title: String(body.title || 'Untitled lesson'),
      description: String(body.description || ''),
      isFree: !!body.isFree,
      videoUrl: body.videoUrl || body.video_url || null,
      pdfKey: body.pdfKey || null,
      pdfUrl: body.pdfUrl || body.pdf_url || null,
      pdfSize: Number(body.pdfSize || 0),
      orderIndex: Number(body.orderIndex || 0),
      createdAt: now,
      updatedAt: now
    };
    await insertLesson(env.KHUB_DB, lesson);
    await db.prepare('UPDATE courses SET lastContentUploaded = ? WHERE id = ?').bind(now, lesson.courseId).run();
    return buildResponse(lesson, 201, createHeaders(origin));
  }
  if (request.method === 'DELETE' && segments.length === 3 && segments[1] === 'lessons') {
    if (!isAuthorized(user, ['admin', 'subadmin', 'teacher'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const lessonRow = await db_findLesson(env.KHUB_DB, segments[2]);
    if (!lessonRow) {
      return buildResponse({ message: 'Lesson not found' }, 404, createHeaders(origin));
    }
    if (normalizeRole(user.role) === 'teacher') {
      const parentCourse = lessonRow ? await queryCourseById(env.KHUB_DB, lessonRow.courseId ?? lessonRow.course_id) : null;
      if (!parentCourse || String(parentCourse.author).toLowerCase() !== String(user.email).toLowerCase()) {
        return buildResponse({ message: 'You can only delete lessons in your own courses' }, 403, createHeaders(origin));
      }
    }
    await deleteLessonById(env.KHUB_DB, segments[2]);
    try {
      await db.prepare('UPDATE courses SET lastContentUploaded = ? WHERE id = ?').bind(now, lessonRow.courseId ?? lessonRow.course_id).run();
    } catch {
      /* best-effort: do not fail deletion if course update fails */
    }
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleCreateAccount(request, env, origin, role) {
  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email || '');
  const password = String(body.password || '');
  const username = String(body.username || body.name || '').trim();
  if (!email || !password || !username) {
    return buildResponse({ message: 'Username, email, and password are required' }, 400, createHeaders(origin));
  }
  if (role === 'admin') {
    const secret = String(body.adminKey || body.secret || '');
    const expected = String(env.ADMIN_SETUP_KEY || '');
    const secretBytes = new TextEncoder().encode(secret);
    const expectedBytes = new TextEncoder().encode(expected);
    if (!expected || !timingSafeEqual(secretBytes, expectedBytes)) {
      return buildResponse({ message: 'Invalid admin key' }, 403, createHeaders(origin));
    }
  } else {
    const currentUser = await authenticateOptional(request, env);
    if (!currentUser || !isAuthorized(currentUser, ['admin'])) {
      return buildResponse({ message: 'Only admins can create sub-admins' }, 403, createHeaders(origin));
    }
  }
  const existingUser = await queryUserByEmail(env.KHUB_DB, email);
  if (existingUser) {
    return buildResponse({ message: 'Email already registered' }, 400, createHeaders(origin));
  }
  const config = getConfig(env);
  const now = new Date().toISOString();
  const user = {
    id: crypto.randomUUID(),
    username,
    name: username,
    email,
    passwordHash: await hashPassword(password, config.bcryptRounds),
    role,
    status: 'active',
    emailVerifiedAt: null,
    createdAt: now,
    updatedAt: now
  };
  await insertUser(env.KHUB_DB, user);
  return buildResponse({ user: sanitizeUser(user) }, 201, createHeaders(origin));
}

async function handleAdminUsers(request, env, origin, user) {
  if (!user || !isAuthorized(user, ['admin', 'subadmin'])) {
    return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
  }
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  if (request.method === 'GET' && url.pathname === '/admin/users') {
    const rows = await queryAllRows(env.KHUB_DB, 'users');
    return buildResponse(rows.map(sanitizeUser), 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && segments.length === 3 && segments[1] === 'users') {
    if (!isAuthorized(user, ['admin'])) {
      return buildResponse({ message: 'Only admins can delete users' }, 403, createHeaders(origin));
    }
    await softDeleteRowById(env.KHUB_DB, 'users', segments[2]);
    await revokeUserRefreshSessions(env.KHUB_DB, segments[2]);
    await auditLog(env, user, 'user.delete', 'user', segments[2], null, request);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && segments.length === 3 && segments[1] === 'teachers') {
    if (!isAuthorized(user, ['admin'])) {
      return buildResponse({ message: 'Only admins can delete teachers' }, 403, createHeaders(origin));
    }
    await softDeleteRowById(env.KHUB_DB, 'teachers', segments[2]);
    await auditLog(env, user, 'teacher.delete', 'teacher', segments[2], null, request);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiCourseQA(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const role = normalizeRole(user.role);
  const isStaff = role === 'admin' || role === 'subadmin';

  // GET/POST /api/courses/:courseId/questions
  if (segments.length === 4 && segments[1] === 'courses' && segments[3] === 'questions') {
    const courseId = segments[2];
    if (request.method === 'GET') {
      // Verify course exists and user has access
      const course = await env.KHUB_DB.prepare('SELECT id FROM courses WHERE id = ? AND deletedAt IS NULL').bind(courseId).first();
      if (!course) return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));

      const access = await getAccessLevel(env.KHUB_DB, user, courseId);
      if (access.level === 'anonymous') return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));

      const rows = await env.KHUB_DB.prepare(
        'SELECT cq.id, cq.courseId, cq.lessonId, cq.userId, cq.userEmail, cq.username, cq.title, cq.content, cq.createdAt, cq.updatedAt FROM course_questions cq WHERE cq.courseId = ? ORDER BY cq.createdAt DESC'
      ).bind(courseId).all();
      return buildResponse(rows.results || [], 200, createHeaders(origin));
    }
    if (request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const title = String(body.title || '').trim();
      const content = String(body.content || '').trim();
      const lessonId = body.lessonId || null;
      if (!title || !content) {
        return buildResponse({ message: 'Title and content are required' }, 400, createHeaders(origin));
      }
      const now = new Date().toISOString();
      await env.KHUB_DB.prepare(
        'INSERT INTO course_questions (id, courseId, lessonId, userId, userEmail, username, title, content, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(crypto.randomUUID(), courseId, lessonId, user.id, user.email, user.username || user.name || user.email, title, content, now, now).run();
      return buildResponse({ message: 'Question posted' }, 201, createHeaders(origin));
    }
  }

  // POST /api/questions/:questionId/answers
  if (segments.length === 4 && segments[1] === 'questions' && segments[3] === 'answers') {
    const questionId = segments[2];
    if (request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const content = String(body.content || '').trim();
      if (!content) {
        return buildResponse({ message: 'Content is required' }, 400, createHeaders(origin));
      }
      const question = await env.KHUB_DB.prepare('SELECT * FROM course_questions WHERE id = ?').bind(questionId).first();
      if (!question) return buildResponse({ message: 'Question not found' }, 404, createHeaders(origin));
      const now = new Date().toISOString();
      await env.KHUB_DB.prepare(
        'INSERT INTO course_answers (id, questionId, userId, userEmail, content, isAccepted, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, 0, ?, ?)'
      ).bind(crypto.randomUUID(), questionId, user.id, user.email, content, now, now).run();
      return buildResponse({ message: 'Answer posted' }, 201, createHeaders(origin));
    }
  }

  // PUT /api/answers/:answerId/accept
  if (segments.length === 4 && segments[1] === 'answers' && segments[3] === 'accept') {
    const answerId = segments[2];
    if (request.method === 'PUT') {
      const answer = await env.KHUB_DB.prepare('SELECT a.*, q.userId AS questionUserId FROM course_answers a JOIN course_questions q ON q.id = a.questionId WHERE a.id = ?').bind(answerId).first();
      if (!answer) return buildResponse({ message: 'Answer not found' }, 404, createHeaders(origin));
      if (String(answer.questionUserId).toLowerCase() !== String(user.email).toLowerCase() && !isStaff) {
        return buildResponse({ message: 'Only the question author or staff can accept answers' }, 403, createHeaders(origin));
      }
      // Unset any previously accepted answer for this question
      await env.KHUB_DB.prepare('UPDATE course_answers SET isAccepted = 0 WHERE questionId = ?').bind(answer.questionId).run();
      await env.KHUB_DB.prepare('UPDATE course_answers SET isAccepted = 1 WHERE id = ?').bind(answerId).run();
      return buildResponse({ message: 'Answer accepted' }, 200, createHeaders(origin));
    }
  }

  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiCourses(request, env, origin, user) {
  const method = request.method;
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const courseId = segments[2];
  const role = normalizeRole(user?.role);

  if (method === 'GET' && url.pathname === '/api/courses') {
    return buildResponse(await listCourses(env.KHUB_DB, user), 200, createHeaders(origin));
  }

  if (method === 'GET' && url.pathname === '/api/courses/popular') {
    return buildResponse(await listPopularCourses(env.KHUB_DB), 200, createHeaders(origin));
  }

  if (method === 'GET' && segments.length === 4 && segments[1] === 'courses' && segments[3] === 'ratings') {
    return buildResponse(await getCourseRatingStats(env.KHUB_DB, segments[2]), 200, createHeaders(origin));
  }

  if (method === 'GET' && segments.length === 3 && courseId) {
    const course = await queryCourseById(env.KHUB_DB, courseId);
    if (!course || (!course.published && !canPreviewCourse(user, course))) {
      return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    }
    return buildResponse(course, 200, createHeaders(origin));
  }
 
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
 
  if (method === 'POST' && url.pathname === '/api/courses') {
    if (!isAuthorized(user, ['admin', 'sub-admin', 'teacher'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    let teacherProfile = null;
    if (role === 'teacher') {
      teacherProfile = await queryTeacherByEmail(env.KHUB_DB, user.email);
      if (!teacherProfile || !teacherProfile.permitted) {
        return buildResponse({ message: 'Admin permission required before you can create courses' }, 403, createHeaders(origin));
      }
    }
    const body = await request.json().catch(() => ({}));
    const assignedTeacher = role === 'teacher'
      ? teacherProfile
      : body.instructorId && body.instructorId !== '__admin__'
        ? await queryTeacherById(env.KHUB_DB, String(body.instructorId))
        : null;
    if (body.instructorId && body.instructorId !== '__admin__' && !assignedTeacher) {
      return buildResponse({ message: 'Selected instructor was not found' }, 400, createHeaders(origin));
    }
    if (assignedTeacher && !assignedTeacher.permitted) {
      return buildResponse({ message: 'Selected instructor is not approved to teach' }, 400, createHeaders(origin));
    }
    const requestedPublished = body.status !== undefined
      ? String(body.status).toLowerCase() === 'published'
      : body.published === undefined
        ? true
        : parseBoolean(body.published);
    if (role === 'teacher' && requestedPublished) {
      return buildResponse({ message: 'Only an admin can publish a course' }, 403, createHeaders(origin));
    }
    const course = {
      id: crypto.randomUUID(),
      title: String(body.title || '').trim(),
      description: String(body.description || '').trim(),
      price: Number(body.price ?? 0),
      author: assignedTeacher?.email || user.email,
      parts: Number(body.parts || 1),
      cover: String(body.cover || '').trim(),
      categoryId: body.categoryId ? String(body.categoryId) : null,
      instructorId: assignedTeacher?.id || null,
      discountPrice: body.discountPrice === '' || body.discountPrice === null || body.discountPrice === undefined
        ? null
        : Number(body.discountPrice),
      durationHours: Number(body.durationHours || 0),
      level: String(body.level || 'beginner').toLowerCase(),
      isFeatured: parseBoolean(body.isFeatured),
      published: requestedPublished,
      contentComingSoon: parseBoolean(body.contentComingSoon),
      ...normalizeCourseMetadata(body),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const validationError = await validateCourse(env.KHUB_DB, course, { requireReady: course.published });
    if (validationError) return buildResponse({ message: validationError }, 400, createHeaders(origin));
    await insertCourse(env.KHUB_DB, course);
    await auditLog(env, user, 'course.create', 'course', course.id, {
      title: course.title,
      author: course.author,
    }, request);
    return buildResponse(normalizeCourse(course), 201, createHeaders(origin));
  }
 
  if (method === 'PUT' && courseId) {
    if (!isAuthorized(user, ['admin', 'sub-admin', 'teacher'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    if (role === 'teacher') {
      const owned = await queryCourseById(env.KHUB_DB, courseId);
      if (!owned || String(owned.author).toLowerCase() !== String(user.email).toLowerCase()) {
        return buildResponse({ message: 'You can only update your own courses' }, 403, createHeaders(origin));
      }
    }
    const body = await request.json().catch(() => ({}));
    const existing = await queryCourseById(env.KHUB_DB, courseId);
    if (!existing) return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    const instructorWasProvided = Object.prototype.hasOwnProperty.call(body, 'instructorId');
    let assignedTeacher = null;
    let author = existing.author;
    let instructorId = existing.instructorId;
    if (role === 'teacher') {
      const teacherProfile = await queryTeacherByEmail(env.KHUB_DB, user.email);
      if (!teacherProfile || !teacherProfile.permitted) {
        return buildResponse({ message: 'Admin permission required before you can manage courses' }, 403, createHeaders(origin));
      }
      author = user.email;
      instructorId = teacherProfile.id;
    } else if (instructorWasProvided) {
      if (body.instructorId && body.instructorId !== '__admin__') {
        assignedTeacher = await queryTeacherById(env.KHUB_DB, String(body.instructorId));
        if (!assignedTeacher) return buildResponse({ message: 'Selected instructor was not found' }, 400, createHeaders(origin));
        if (!assignedTeacher.permitted) {
          return buildResponse({ message: 'Selected instructor is not approved to teach' }, 400, createHeaders(origin));
        }
        author = assignedTeacher.email;
        instructorId = assignedTeacher.id;
      } else {
        author = user.email;
        instructorId = null;
      }
    }
    const published = body.status !== undefined
      ? String(body.status).toLowerCase() === 'published'
      : body.published === undefined
        ? existing.published
        : parseBoolean(body.published);
    if (role === 'teacher' && published) {
      return buildResponse({ message: 'Only an admin can publish a course' }, 403, createHeaders(origin));
    }
    const patch = {
      title: body.title !== undefined ? String(body.title).trim() : existing.title,
      description: body.description !== undefined ? String(body.description).trim() : existing.description,
      price: body.price !== undefined ? Number(body.price) : existing.price,
      author,
      parts: body.parts !== undefined ? Number(body.parts) : existing.parts,
      cover: body.cover !== undefined ? String(body.cover || '').trim() : existing.cover,
      categoryId: body.categoryId !== undefined ? (body.categoryId ? String(body.categoryId) : null) : existing.categoryId,
      instructorId,
      discountPrice: body.discountPrice !== undefined
        ? (body.discountPrice === '' || body.discountPrice === null ? null : Number(body.discountPrice))
        : existing.discountPrice,
      durationHours: body.durationHours !== undefined ? Number(body.durationHours) : existing.durationHours,
      level: body.level !== undefined ? String(body.level).toLowerCase() : existing.level,
      isFeatured: body.isFeatured !== undefined ? parseBoolean(body.isFeatured) : existing.isFeatured,
      published,
      contentComingSoon: body.contentComingSoon !== undefined
        ? parseBoolean(body.contentComingSoon)
        : existing.contentComingSoon,
      ...normalizeCourseMetadata({ ...existing, ...body })
    };
    const validationError = await validateCourse(env.KHUB_DB, { ...existing, ...patch }, {
      requireReady: published && !existing.published
    });
    if (validationError) return buildResponse({ message: validationError }, 400, createHeaders(origin));
    const updated = await updateCourse(env.KHUB_DB, courseId, patch);
    await auditLog(env, user, 'course.update', 'course', courseId, {
      title: patch.title,
      published: patch.published,
    }, request);
    if (!updated) return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    return buildResponse(updated, 200, createHeaders(origin));
  }
 
  if (method === 'DELETE' && courseId) {
    if (!isAuthorized(user, ['admin'])) {
      return buildResponse({ message: 'Only admin may delete' }, 403, createHeaders(origin));
    }
    await deleteCourse(env.KHUB_DB, courseId);
    await auditLog(env, user, 'course.delete', 'course', courseId, null, request);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
 
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiTeacherAnalytics(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const role = normalizeRole(user.role);
  if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
    return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
  }
  const url = new URL(request.url);
  const courseMatch = url.pathname.match(/^\/api\/teacher\/courses\/([^/]+)\/analytics$/);
  if (request.method === 'GET' && url.pathname === '/api/teacher/analytics') {
    // Platform-level stats for teacher's own courses
    const myCourses = await env.KHUB_DB.prepare(
      'SELECT id FROM courses WHERE deletedAt IS NULL AND LOWER(author) = ?'
    ).bind(String(user.email).toLowerCase()).all();
    const myCourseIds = new Set((myCourses.results || []).map((r) => String(r.id)));
    if (myCourseIds.size === 0) {
      return buildResponse({ courses: 0, students: 0, avgCompletion: 0, avgRating: 0, recentEnrollments: 0 }, 200, createHeaders(origin));
    }
    const placeholders = Array.from(myCourseIds).map(() => '?').join(',');
    const [studentRows, progressRows, reviewRows, subRows] = await Promise.all([
      env.KHUB_DB.prepare(`SELECT DISTINCT userEmail FROM subscriptions WHERE courseId IN (${placeholders})`).bind(...Array.from(myCourseIds)).all(),
      env.KHUB_DB.prepare(`SELECT lessonId FROM lesson_progress WHERE userId IN (SELECT userEmail FROM subscriptions WHERE courseId IN (${placeholders}))`).bind(...Array.from(myCourseIds)).all(),
      env.KHUB_DB.prepare(`SELECT rating FROM reviews WHERE courseId IN (${placeholders}) AND deletedAt IS NULL`).bind(...Array.from(myCourseIds)).all(),
      env.KHUB_DB.prepare(`SELECT createdAt FROM subscriptions WHERE courseId IN (${placeholders})`).bind(...Array.from(myCourseIds)).all(),
    ]);
    const ratings = (reviewRows.results || []).map((r) => Number(r.rating)).filter((r) => r > 0);
    const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const recentEnrollments = (subRows.results || []).filter((s) => new Date(s.createdAt) >= new Date(thirtyDaysAgo)).length;
    return buildResponse({
      courses: myCourseIds.size,
      students: new Set((studentRows.results || []).map((r) => r.userEmail)).size,
      avgCompletion: progressRows.results ? Math.round((progressRows.results.length / Math.max(myCourseIds.size * 1, 1)) * 100) : 0,
      avgRating: Math.round(avgRating * 10) / 10,
      recentEnrollments,
    }, 200, createHeaders(origin));
  }
  if (request.method === 'GET' && courseMatch) {
    const courseId = courseMatch[1];
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const [progressRows, reviewRows, subRows] = await Promise.all([
      env.KHUB_DB.prepare('SELECT lessonId FROM lesson_progress WHERE courseId = ?').bind(courseId).all(),
      env.KHUB_DB.prepare('SELECT rating FROM reviews WHERE courseId = ? AND deletedAt IS NULL').bind(courseId).all(),
      env.KHUB_DB.prepare('SELECT userEmail, createdAt FROM subscriptions WHERE courseId = ?').bind(courseId).all(),
    ]);
    const ratings = (reviewRows.results || []).map((r) => Number(r.rating)).filter((r) => r > 0);
    const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
    const lessonRows = await env.KHUB_DB.prepare('SELECT id FROM lessons WHERE courseId = ? AND deletedAt IS NULL').bind(courseId).all();
    const totalLessons = lessonRows.results ? lessonRows.results.length : 0;
    const completedCount = progressRows.results ? progressRows.results.length : 0;
    const avgCompletion = totalLessons > 0 ? Math.round((completedCount / (totalLessons * Math.max((subRows.results || []).length, 1))) * 100) : 0;
    return buildResponse({
      courseId,
      totalLessons,
      completedCount,
      avgCompletion,
      avgRating: Math.round(avgRating * 10) / 10,
      studentCount: new Set((subRows.results || []).map((r) => r.userEmail)).size,
      recentEnrollments: (subRows.results || []).filter((s) => new Date(s.createdAt) >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)).length,
    }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiTeacherStudents(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const role = normalizeRole(user.role);
  if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
    return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
  }
  const url = new URL(request.url);
  const courseMatch = url.pathname.match(/^\/api\/teacher\/courses\/([^/]+)\/students(?:\/([^/]+))?\/progress$/);
  const courseMatch2 = url.pathname.match(/^\/api\/teacher\/courses\/([^/]+)\/students\/?$/);
  if (request.method === 'GET' && courseMatch2) {
    const courseId = courseMatch2[1];
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const subRows = await env.KHUB_DB.prepare(
      'SELECT s.userEmail, s.paymentPlan, s.active, s.expiresAt, s.payments, s.createdAt FROM subscriptions s WHERE s.courseId = ?'
    ).bind(courseId).all();
    const students = (subRows.results || []).map((sub) => ({
      userEmail: sub.userEmail,
      paymentPlan: sub.paymentPlan,
      active: sub.active === 1 || sub.active === true,
      expiresAt: sub.expiresAt,
      payments: typeof sub.payments === 'string' ? JSON.parse(sub.payments || '[]') : sub.payments,
      createdAt: sub.createdAt,
    }));
    return buildResponse(students, 200, createHeaders(origin));
  }
  if (request.method === 'GET' && courseMatch) {
    const courseId = courseMatch[1];
    const userId = courseMatch[2];
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const rows = await env.KHUB_DB.prepare(
      'SELECT lp.lessonId, lp.completedAt, lp.positionSeconds, lp.durationSeconds FROM lesson_progress lp WHERE lp.courseId = ? AND lp.userId = ? ORDER BY lp.completedAt DESC'
    ).bind(courseId, userId).all();
    const totalLessons = await env.KHUB_DB.prepare('SELECT COUNT(*) AS total FROM lessons WHERE courseId = ? AND deletedAt IS NULL').bind(courseId).first();
    const total = Number(totalLessons?.total || 0);
    return buildResponse({
      courseId,
      userId,
      totalLessons: total,
      completedLessons: rows.results ? rows.results.length : 0,
      progress: total > 0 ? Math.round((rows.results ? rows.results.length : 0) / total * 100) : 0,
      lessons: (rows.results || []).map((r) => ({
        lessonId: r.lessonId,
        completedAt: r.completedAt,
        positionSeconds: r.positionSeconds || 0,
        durationSeconds: r.durationSeconds || 0,
      })),
    }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiAssignments(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const role = normalizeRole(user.role);
  if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
    return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
  }
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const assignmentId = segments[segments.length - 1];
  if (request.method === 'GET' && url.pathname === '/api/assignments') {
    const myCourses = await env.KHUB_DB.prepare(
      'SELECT id FROM courses WHERE deletedAt IS NULL AND LOWER(author) = ?'
    ).bind(String(user.email).toLowerCase()).all();
    const myCourseIds = new Set((myCourses.results || []).map((r) => String(r.id)));
    const placeholders = myCourseIds.size ? Array.from(myCourseIds).map(() => '?').join(',') : "''";
    const rows = await env.KHUB_DB.prepare(`SELECT * FROM assignments WHERE courseId IN (${placeholders}) ORDER BY createdAt DESC`).bind(...Array.from(myCourseIds)).all();
    return buildResponse(rows.results || [], 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/assignments') {
    const body = await request.json().catch(() => ({}));
    const courseId = String(body.courseId || '');
    if (!courseId) return buildResponse({ message: 'courseId is required' }, 400, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const now = new Date().toISOString();
    const assignment = {
      id: crypto.randomUUID(),
      courseId,
      lessonId: body.lessonId || null,
      title: String(body.title || 'Untitled Assignment'),
      instructions: String(body.instructions || ''),
      dueDate: body.dueDate || null,
      points: Number(body.points || 100),
      createdAt: now,
      updatedAt: now,
    };
    await env.KHUB_DB.prepare(
      'INSERT INTO assignments (id, courseId, lessonId, title, instructions, dueDate, points, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(assignment.id, assignment.courseId, assignment.lessonId, assignment.title, assignment.instructions, assignment.dueDate, assignment.points, assignment.createdAt, assignment.updatedAt).run();
    await auditLog(env, user, 'assignment.create', 'assignment', assignment.id, { courseId, title: assignment.title }, request);
    return buildResponse(assignment, 201, createHeaders(origin));
  }
  if (request.method === 'PUT' && assignmentId && url.pathname.startsWith('/api/assignments/')) {
    const body = await request.json().catch(() => ({}));
    const existing = await env.KHUB_DB.prepare('SELECT * FROM assignments WHERE id = ?').bind(assignmentId).first();
    if (!existing) return buildResponse({ message: 'Assignment not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, existing.courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const now = new Date().toISOString();
    await env.KHUB_DB.prepare(
      'UPDATE assignments SET title = ?, instructions = ?, dueDate = ?, points = ?, updatedAt = ? WHERE id = ?'
    ).bind(body.title !== undefined ? String(body.title) : existing.title, body.instructions !== undefined ? String(body.instructions) : existing.instructions, body.dueDate !== undefined ? body.dueDate : existing.dueDate, body.points !== undefined ? Number(body.points) : existing.points, now, assignmentId).run();
    await auditLog(env, user, 'assignment.update', 'assignment', assignmentId, { title: body.title }, request);
    return buildResponse({ ...existing, title: body.title !== undefined ? String(body.title) : existing.title, updatedAt: now }, 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && assignmentId && url.pathname.startsWith('/api/assignments/')) {
    const existing = await env.KHUB_DB.prepare('SELECT * FROM assignments WHERE id = ?').bind(assignmentId).first();
    if (!existing) return buildResponse({ message: 'Assignment not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, existing.courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    await env.KHUB_DB.prepare('DELETE FROM assignments WHERE id = ?').bind(assignmentId).run();
    await auditLog(env, user, 'assignment.delete', 'assignment', assignmentId, null, request);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiAssignmentSubmissions(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const role = normalizeRole(user.role);
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const submissionId = segments[segments.length - 2];
  if (request.method === 'GET' && url.pathname.match(/^\/api\/assignments\/[^/]+\/submissions$/)) {
    const assignmentId = segments[segments.length - 2];
    const assignment = await env.KHUB_DB.prepare('SELECT * FROM assignments WHERE id = ?').bind(assignmentId).first();
    if (!assignment) return buildResponse({ message: 'Assignment not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, assignment.courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const rows = await env.KHUB_DB.prepare('SELECT * FROM assignment_submissions WHERE assignmentId = ? ORDER BY submittedAt DESC').bind(assignmentId).all();
    return buildResponse(rows.results || [], 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname.match(/^\/api\/assignments\/[^/]+\/submit$/)) {
    const assignmentId = segments[segments.length - 2];
    const assignment = await env.KHUB_DB.prepare('SELECT * FROM assignments WHERE id = ?').bind(assignmentId).first();
    if (!assignment) return buildResponse({ message: 'Assignment not found' }, 404, createHeaders(origin));
    const body = await request.json().catch(() => ({}));
    const now = new Date().toISOString();
    const submission = {
      id: crypto.randomUUID(),
      assignmentId,
      userId: user.id,
      userEmail: user.email,
      content: String(body.content || ''),
      fileKey: body.fileKey || null,
      fileUrl: body.fileUrl || null,
      grade: null,
      feedback: null,
      submittedAt: now,
      gradedAt: null,
      gradedBy: null,
    };
    await env.KHUB_DB.prepare(
      'INSERT OR REPLACE INTO assignment_submissions (id, assignmentId, userId, userEmail, content, fileKey, fileUrl, grade, feedback, submittedAt, gradedAt, gradedBy) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(submission.id, submission.assignmentId, submission.userId, submission.userEmail, submission.content, submission.fileKey, submission.fileUrl, submission.grade, submission.feedback, submission.submittedAt, submission.gradedAt, submission.gradedBy).run();
    return buildResponse(submission, 201, createHeaders(origin));
  }
  if (request.method === 'PUT' && submissionId && url.pathname.startsWith('/api/submissions/') && url.pathname.endsWith('/grade')) {
    if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const submission = await env.KHUB_DB.prepare('SELECT * FROM assignment_submissions WHERE id = ?').bind(submissionId).first();
    if (!submission) return buildResponse({ message: 'Submission not found' }, 404, createHeaders(origin));
    const assignment = await env.KHUB_DB.prepare('SELECT * FROM assignments WHERE id = ?').bind(submission.assignmentId).first();
    if (!assignment) return buildResponse({ message: 'Assignment not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, assignment.courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const now = new Date().toISOString();
    const grade = body.grade !== undefined ? Number(body.grade) : null;
    const feedback = body.feedback !== undefined ? String(body.feedback) : null;
    await env.KHUB_DB.prepare(
      'UPDATE assignment_submissions SET grade = ?, feedback = ?, gradedAt = ?, gradedBy = ? WHERE id = ?'
    ).bind(grade, feedback, grade !== null ? now : null, grade !== null ? user.id : null, submissionId).run();
    await auditLog(env, user, 'assignment.grade', 'assignment_submission', submissionId, { grade, feedback }, request);
    return buildResponse({ ...submission, grade, feedback, gradedAt: grade !== null ? now : null, gradedBy: grade !== null ? user.id : null }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiQuizzes(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const role = normalizeRole(user.role);
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const quizId = segments[segments.length - 1];
  if (request.method === 'GET' && url.pathname === '/api/quizzes') {
    const myCourses = await env.KHUB_DB.prepare(
      'SELECT id FROM courses WHERE deletedAt IS NULL AND LOWER(author) = ?'
    ).bind(String(user.email).toLowerCase()).all();
    const myCourseIds = new Set((myCourses.results || []).map((r) => String(r.id)));
    const placeholders = myCourseIds.size ? Array.from(myCourseIds).map(() => '?').join('?') : "''";
    const rows = await env.KHUB_DB.prepare(`SELECT * FROM quizzes WHERE courseId IN (${placeholders}) ORDER BY createdAt DESC`).bind(...Array.from(myCourseIds)).all();
    return buildResponse(rows.results || [], 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/quizzes') {
    if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const courseId = String(body.courseId || '');
    if (!courseId) return buildResponse({ message: 'courseId is required' }, 400, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const now = new Date().toISOString();
    const quiz = {
      id: crypto.randomUUID(),
      courseId,
      lessonId: body.lessonId || null,
      title: String(body.title || 'Untitled Quiz'),
      passingScore: Number(body.passingScore || 70),
      createdAt: now,
      updatedAt: now,
    };
    await env.KHUB_DB.prepare(
      'INSERT INTO quizzes (id, courseId, lessonId, title, passingScore, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(quiz.id, quiz.courseId, quiz.lessonId, quiz.title, quiz.passingScore, quiz.createdAt, quiz.updatedAt).run();
    if (Array.isArray(body.questions)) {
      for (const [qIdx, q] of body.questions.entries()) {
        const qId = crypto.randomUUID();
        await env.KHUB_DB.prepare(
          'INSERT INTO quiz_questions (id, quizId, question, points, orderIndex) VALUES (?, ?, ?, ?, ?)'
        ).bind(qId, quiz.id, String(q.question || ''), Number(q.points || 1), qIdx).run();
        if (Array.isArray(q.options)) {
          for (const [oIdx, o] of q.options.entries()) {
            await env.KHUB_DB.prepare(
              'INSERT INTO quiz_options (id, questionId, optionText, isCorrect, orderIndex) VALUES (?, ?, ?, ?, ?)'
            ).bind(crypto.randomUUID(), qId, String(o.optionText || ''), o.isCorrect ? 1 : 0, oIdx).run();
          }
        }
      }
    }
    await auditLog(env, user, 'quiz.create', 'quiz', quiz.id, { courseId, title: quiz.title }, request);
    return buildResponse({ ...quiz, questions: body.questions || [] }, 201, createHeaders(origin));
  }
  if (request.method === 'GET' && segments.length === 4 && segments[1] === 'quizzes' && segments[3] === 'questions') {
    const targetQuizId = segments[2];
    const quiz = await env.KHUB_DB.prepare('SELECT * FROM quizzes WHERE id = ?').bind(targetQuizId).first();
    if (!quiz) return buildResponse({ message: 'Quiz not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, quiz.courseId);
    if (!owned && role !== 'admin' && role !== 'subadmin') {
      // Learners can view questions for quizzes in enrolled courses
      const access = await getAccessLevel(env.KHUB_DB, user, quiz.courseId);
      if (access.level === 'anonymous' || access.level === 'free') return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const questions = await env.KHUB_DB.prepare('SELECT * FROM quiz_questions WHERE quizId = ? ORDER BY orderIndex ASC').bind(targetQuizId).all();
    const result = [];
    for (const q of questions.results || []) {
      const options = await env.KHUB_DB.prepare('SELECT id, optionText, orderIndex FROM quiz_options WHERE questionId = ? ORDER BY orderIndex ASC').bind(q.id).all();
      result.push({ ...q, options: options.results || [] });
    }
    return buildResponse(result, 200, createHeaders(origin));
  }
  if (request.method === 'POST' && segments.length === 4 && segments[1] === 'quizzes' && segments[3] === 'attempt') {
    const targetQuizId = segments[2];
    const quiz = await env.KHUB_DB.prepare('SELECT * FROM quizzes WHERE id = ?').bind(targetQuizId).first();
    if (!quiz) return buildResponse({ message: 'Quiz not found' }, 404, createHeaders(origin));
    const access = await getAccessLevel(env.KHUB_DB, user, quiz.courseId);
    if (access.level === 'anonymous' || access.level === 'free') return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const body = await request.json().catch(() => ({}));
    const answers = body.answers || [];
    let score = 0;
    let totalPoints = 0;
    const questionRows = await env.KHUB_DB.prepare('SELECT id, points FROM quiz_questions WHERE quizId = ?').bind(targetQuizId).all();
    for (const q of questionRows.results || []) {
      totalPoints += Number(q.points || 0);
      const answer = answers.find((a) => a.questionId === q.id);
      if (answer && answer.optionId) {
        const option = await env.KHUB_DB.prepare('SELECT isCorrect FROM quiz_options WHERE id = ?').bind(answer.optionId).first();
        if (option && option.isCorrect === 1) score += Number(q.points || 0);
      }
    }
    const passed = totalPoints > 0 ? (score / totalPoints) * 100 >= quiz.passingScore : false;
    const now = new Date().toISOString();
    const attemptId = crypto.randomUUID();
    await env.KHUB_DB.prepare(
      'INSERT INTO quiz_attempts (id, quizId, userId, score, passed, startedAt, completedAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(attemptId, targetQuizId, user.id, score, passed ? 1 : 0, body.startedAt || now, now).run();
    for (const ans of answers) {
      const option = ans.optionId ? await env.KHUB_DB.prepare('SELECT isCorrect FROM quiz_options WHERE id = ?').bind(ans.optionId).first() : null;
      await env.KHUB_DB.prepare(
        'INSERT INTO quiz_answers (id, attemptId, questionId, optionId, isCorrect) VALUES (?, ?, ?, ?, ?)'
      ).bind(crypto.randomUUID(), attemptId, ans.questionId, ans.optionId || null, option && option.isCorrect === 1 ? 1 : 0).run();
    }
    return buildResponse({ attemptId, score, totalPoints, passed, percentage: totalPoints > 0 ? Math.round((score / totalPoints) * 100) : 0 }, 201, createHeaders(origin));
  }
  if (request.method === 'GET' && segments.length === 4 && segments[1] === 'quizzes' && segments[3] === 'attempts') {
    const targetQuizId = segments[2];
    const quiz = await env.KHUB_DB.prepare('SELECT * FROM quizzes WHERE id = ?').bind(targetQuizId).first();
    if (!quiz) return buildResponse({ message: 'Quiz not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, quiz.courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const rows = await env.KHUB_DB.prepare('SELECT * FROM quiz_attempts WHERE quizId = ? ORDER BY completedAt DESC NULLS LAST, startedAt DESC').bind(targetQuizId).all();
    return buildResponse(rows.results || [], 200, createHeaders(origin));
  }
  if (request.method === 'PUT' && quizId && url.pathname.startsWith('/api/quizzes/') && !url.pathname.includes('/questions') && !url.pathname.includes('/attempts')) {
    if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const existing = await env.KHUB_DB.prepare('SELECT * FROM quizzes WHERE id = ?').bind(quizId).first();
    if (!existing) return buildResponse({ message: 'Quiz not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, existing.courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const now = new Date().toISOString();
    await env.KHUB_DB.prepare(
      'UPDATE quizzes SET title = ?, passingScore = ?, updatedAt = ? WHERE id = ?'
    ).bind(body.title !== undefined ? String(body.title) : existing.title, body.passingScore !== undefined ? Number(body.passingScore) : existing.passingScore, now, quizId).run();
    await auditLog(env, user, 'quiz.update', 'quiz', quizId, { title: body.title }, request);
    return buildResponse({ ...existing, title: body.title !== undefined ? String(body.title) : existing.title, passingScore: body.passingScore !== undefined ? Number(body.passingScore) : existing.passingScore, updatedAt: now }, 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && quizId && url.pathname.startsWith('/api/quizzes/')) {
    if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const existing = await env.KHUB_DB.prepare('SELECT * FROM quizzes WHERE id = ?').bind(quizId).first();
    if (!existing) return buildResponse({ message: 'Quiz not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, existing.courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    await env.KHUB_DB.prepare('DELETE FROM quizzes WHERE id = ?').bind(quizId).run();
    await auditLog(env, user, 'quiz.delete', 'quiz', quizId, null, request);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiCourseAnnouncements(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const role = normalizeRole(user.role);
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const announcementId = segments[segments.length - 1];
  const courseId = segments[2];
  if (request.method === 'GET' && url.pathname.match(/^\/api\/courses\/[^/]+\/announcements\/?$/)) {
    const course = await env.KHUB_DB.prepare('SELECT id FROM courses WHERE id = ? AND deletedAt IS NULL').bind(courseId).first();
    if (!course) return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    const access = await getAccessLevel(env.KHUB_DB, user, courseId);
    if (access.level === 'anonymous') return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const rows = await env.KHUB_DB.prepare('SELECT * FROM course_announcements WHERE courseId = ? ORDER BY publishedAt DESC').bind(courseId).all();
    return buildResponse(rows.results || [], 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname.match(/^\/api\/courses\/[^/]+\/announcements\/?$/)) {
    if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const targetCourseId = String(body.courseId || courseId || '');
    if (!targetCourseId) return buildResponse({ message: 'courseId is required' }, 400, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, targetCourseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const now = new Date().toISOString();
    const announcement = {
      id: crypto.randomUUID(),
      courseId: targetCourseId,
      authorId: user.id,
      title: String(body.title || 'Announcement'),
      content: String(body.content || ''),
      publishedAt: now,
      createdAt: now,
    };
    await env.KHUB_DB.prepare(
      'INSERT INTO course_announcements (id, courseId, authorId, title, content, publishedAt, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(announcement.id, announcement.courseId, announcement.authorId, announcement.title, announcement.content, announcement.publishedAt, announcement.createdAt).run();
    await auditLog(env, user, 'announcement.create', 'announcement', announcement.id, { courseId: targetCourseId, title: announcement.title }, request);
    return buildResponse(announcement, 201, createHeaders(origin));
  }
  if (request.method === 'PUT' && announcementId && url.pathname.startsWith('/api/courses/') && url.pathname.includes('/announcements/')) {
    if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const existing = await env.KHUB_DB.prepare('SELECT * FROM course_announcements WHERE id = ?').bind(announcementId).first();
    if (!existing) return buildResponse({ message: 'Announcement not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, existing.courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const body = await request.json().catch(() => ({}));
    const now = new Date().toISOString();
    await env.KHUB_DB.prepare(
      'UPDATE course_announcements SET title = ?, content = ?, updatedAt = ? WHERE id = ?'
    ).bind(body.title !== undefined ? String(body.title) : existing.title, body.content !== undefined ? String(body.content) : existing.content, now, announcementId).run();
    return buildResponse({ ...existing, title: body.title !== undefined ? String(body.title) : existing.title, content: body.content !== undefined ? String(body.content) : existing.content, updatedAt: now }, 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && announcementId && url.pathname.startsWith('/api/courses/') && url.pathname.includes('/announcements/')) {
    if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const existing = await env.KHUB_DB.prepare('SELECT * FROM course_announcements WHERE id = ?').bind(announcementId).first();
    if (!existing) return buildResponse({ message: 'Announcement not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, existing.courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    await env.KHUB_DB.prepare('DELETE FROM course_announcements WHERE id = ?').bind(announcementId).run();
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiTeachingCalendar(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const role = normalizeRole(user.role);
  if (role !== 'teacher' && role !== 'admin' && role !== 'subadmin') {
    return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
  }
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname === '/api/teacher/calendar') {
    const teacherId = role === 'teacher' ? user.id : url.searchParams.get('teacherId') || user.id;
    const rows = await env.KHUB_DB.prepare('SELECT * FROM teaching_events WHERE teacherId = ? ORDER BY startsAt ASC').bind(teacherId).all();
    return buildResponse(rows.results || [], 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/teacher/calendar') {
    const body = await request.json().catch(() => ({}));
    const now = new Date().toISOString();
    const event = {
      id: crypto.randomUUID(),
      teacherId: role === 'teacher' ? user.id : body.teacherId || user.id,
      title: String(body.title || 'Event'),
      startsAt: String(body.startsAt || now),
      endsAt: String(body.endsAt || now),
      type: String(body.type || 'office_hours'),
      createdAt: now,
    };
    await env.KHUB_DB.prepare(
      'INSERT INTO teaching_events (id, teacherId, title, startsAt, endsAt, type, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(event.id, event.teacherId, event.title, event.startsAt, event.endsAt, event.type, event.createdAt).run();
    return buildResponse(event, 201, createHeaders(origin));
  }
  if (request.method === 'PUT' && url.pathname.startsWith('/api/teacher/calendar/')) {
    const eventId = url.pathname.split('/').pop();
    const body = await request.json().catch(() => ({}));
    const existing = await env.KHUB_DB.prepare('SELECT * FROM teaching_events WHERE id = ?').bind(eventId).first();
    if (!existing) return buildResponse({ message: 'Event not found' }, 404, createHeaders(origin));
    if (role === 'teacher' && String(existing.teacherId) !== String(user.id)) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const now = new Date().toISOString();
    await env.KHUB_DB.prepare(
      'UPDATE teaching_events SET title = ?, startsAt = ?, endsAt = ?, type = ?, updatedAt = ? WHERE id = ?'
    ).bind(body.title !== undefined ? String(body.title) : existing.title, body.startsAt !== undefined ? String(body.startsAt) : existing.startsAt, body.endsAt !== undefined ? String(body.endsAt) : existing.endsAt, body.type !== undefined ? String(body.type) : existing.type, now, eventId).run();
    return buildResponse({ ...existing, ...body, updatedAt: now }, 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && url.pathname.startsWith('/api/teacher/calendar/')) {
    const eventId = url.pathname.split('/').pop();
    const existing = await env.KHUB_DB.prepare('SELECT * FROM teaching_events WHERE id = ?').bind(eventId).first();
    if (!existing) return buildResponse({ message: 'Event not found' }, 404, createHeaders(origin));
    if (role === 'teacher' && String(existing.teacherId) !== String(user.id)) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    await env.KHUB_DB.prepare('DELETE FROM teaching_events WHERE id = ?').bind(eventId).run();
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiReviewResponse(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  const reviewId = url.pathname.split('/').pop();
  if (request.method === 'PUT' && url.pathname.endsWith('/response')) {
    const body = await request.json().catch(() => ({}));
    const existing = await env.KHUB_DB.prepare('SELECT * FROM reviews WHERE id = ?').bind(reviewId).first();
    if (!existing) return buildResponse({ message: 'Review not found' }, 404, createHeaders(origin));
    const course = await env.KHUB_DB.prepare('SELECT * FROM courses WHERE id = ? AND deletedAt IS NULL').bind(existing.courseId).first();
    if (!course) return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    const owned = await isTeacherOfCourse(env.KHUB_DB, user, existing.courseId);
    if (!owned) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const now = new Date().toISOString();
    await env.KHUB_DB.prepare(
      'UPDATE reviews SET teacherResponse = ?, respondedAt = ? WHERE id = ?'
    ).bind(String(body.teacherResponse || ''), now, reviewId).run();
    await auditLog(env, user, 'review.response', 'review', reviewId, { teacherResponse: body.teacherResponse }, request);
    return buildResponse({ ...existing, teacherResponse: body.teacherResponse, respondedAt: now }, 200, createHeaders(origin));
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
    if (!isAuthorized(user, ['admin', 'subadmin'])) {
      return buildResponse({ message: 'Only admins may create teacher accounts' }, 403, createHeaders(origin));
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
    await auditLog(env, user, 'teacher.create', 'teacher', teacher.id, {
      name: teacher.name,
      email: teacher.email,
      permitted: teacher.permitted,
    }, request);
    const anyUserRow = await env.KHUB_DB.prepare('SELECT * FROM users WHERE email = ? LIMIT 1').bind(teacher.email).first();
    if (!anyUserRow) {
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
    } else if (anyUserRow.deletedAt) {
      await env.KHUB_DB.prepare('UPDATE users SET deletedAt = NULL, role = ?, status = ?, updatedAt = ? WHERE id = ?')
        .bind('teacher', 'active', new Date().toISOString(), anyUserRow.id)
        .run();
    }
    return buildResponse(teacher, 201, createHeaders(origin));
  }
 
  if (method === 'PUT' && teacherId) {
    if (!isAuthorized(user, ['admin', 'subadmin'])) {
      return buildResponse({ message: 'Only admins may update teacher accounts' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const updated = await updateTeacher(env.KHUB_DB, teacherId, body);
    await auditLog(env, user, 'teacher.update', 'teacher', teacherId, {
      name: body.name,
      email: body.email,
      permitted: body.permitted,
    }, request);
    if (!updated) return buildResponse({ message: 'Teacher not found' }, 404, createHeaders(origin));
    return buildResponse(updated, 200, createHeaders(origin));
  }

  if (method === 'DELETE' && teacherId) {
    if (!isAuthorized(user, ['admin'])) {
      return buildResponse({ message: 'Only admins may delete teacher accounts' }, 403, createHeaders(origin));
    }
    await softDeleteRowById(env.KHUB_DB, 'teachers', teacherId);
    await auditLog(env, user, 'teacher.delete', 'teacher', teacherId, null, request);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
 
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}
 
async function handleApiNotifications(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const notificationId = segments[segments.length - 1];
  const role = normalizeRole(user.role);
  const isStaff = role === 'admin' || role === 'subadmin';
  if (request.method === 'GET' && url.pathname === '/api/notifications') {
    const all = await listNotifications(env.KHUB_DB);
    if (isStaff) {
      return buildResponse(all, 200, createHeaders(origin));
    }
    const mine = all.filter((n) => {
      const to = String(n.toEmail || '').toLowerCase();
      const from = String(n.fromEmail || '').toLowerCase();
      const toRole = String(n.toRole || '').toLowerCase();
      if (to && to === String(user.email).toLowerCase()) return true;
      if (from && from === String(user.email).toLowerCase()) return true;
      if (!to && toRole && toRole === role) return true;
      return false;
    });
    return buildResponse(mine, 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/notifications') {
    const body = await request.json().catch(() => ({}));
    const type = String(body.type || 'message');
    let toEmail = body.to ? normalizeEmail(body.to) : body.toEmail ? normalizeEmail(body.toEmail) : '';
    let toRole = body.toRole ? String(body.toRole).toLowerCase() : '';
    if (!toEmail && !toRole && ['meeting', 'support', 'teacher_application'].includes(type)) {
      toRole = 'admin';
    }
    const now = new Date().toISOString();
    const notification = {
      id: crypto.randomUUID(),
      type,
      fromEmail: String(body.from || body.fromEmail || user.email),
      toEmail,
      toRole,
      message: String(body.message || ''),
      handled: false,
      createdAt: now,
      updatedAt: now
    };
    await insertNotification(env.KHUB_DB, notification);
    return buildResponse(notification, 201, createHeaders(origin));
  }
  // Skip special sub-routes for the general PUT handler
  if (notificationId !== 'preferences' && notificationId !== 'unread-count' && notificationId !== 'read') {
    if (request.method === 'PUT' && notificationId) {
    const existing = await queryRowById(env.KHUB_DB, 'notifications', notificationId);
    if (!existing) return buildResponse({ message: 'Notification not found' }, 404, createHeaders(origin));
    const canModify = isStaff
      || String(existing.fromEmail || '').toLowerCase() === String(user.email).toLowerCase()
      || String(existing.toEmail || '').toLowerCase() === String(user.email).toLowerCase()
      || (!existing.toEmail && String(existing.toRole || '').toLowerCase() === role);
    if (!canModify) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const body = await request.json().catch(() => ({}));
    const updated = await updateNotification(env.KHUB_DB, notificationId, body);
    return buildResponse(updated, 200, createHeaders(origin));
  }
}

  // Notification preferences
  if (notificationId === 'preferences' && url.pathname === '/api/notifications/preferences') {
    if (request.method === 'GET') {
      let prefs = await env.KHUB_DB.prepare('SELECT * FROM notification_preferences WHERE userId = ?').bind(user.id).first();
      if (!prefs) {
        const now = new Date().toISOString();
        await env.KHUB_DB.prepare(
          'INSERT INTO notification_preferences (id, userId, emailEnabled, pushEnabled, categories, updatedAt) VALUES (?, ?, 0, 1, NULL, ?)'
        ).bind(crypto.randomUUID(), user.id, now).run();
        prefs = { userId: user.id, emailEnabled: 0, pushEnabled: 1, categories: null, updatedAt: now };
      }
      return buildResponse(prefs, 200, createHeaders(origin));
    }
    if (request.method === 'PUT') {
      const body = await request.json().catch(() => ({}));
      const now = new Date().toISOString();
      const emailEnabled = body.emailEnabled !== undefined ? (body.emailEnabled ? 1 : 0) : 0;
      const pushEnabled = body.pushEnabled !== undefined ? (body.pushEnabled ? 1 : 0) : 1;
      const categories = body.categories !== undefined ? JSON.stringify(body.categories) : null;
      await env.KHUB_DB.prepare(
        'INSERT OR REPLACE INTO notification_preferences (id, userId, emailEnabled, pushEnabled, categories, updatedAt) VALUES (COALESCE((SELECT id FROM notification_preferences WHERE userId = ?), ?), ?, ?, ?, ?, ?)'
      ).bind(user.id, crypto.randomUUID(), user.id, emailEnabled, pushEnabled, categories, now).run();
      return buildResponse({ userId: user.id, emailEnabled, pushEnabled, categories, updatedAt: now }, 200, createHeaders(origin));
    }
  }

  // Unread count
  if (notificationId === 'unread-count' && url.pathname === '/api/notifications/unread-count') {
    if (request.method === 'GET') {
      const count = await env.KHUB_DB.prepare(
        'SELECT COUNT(*) AS total FROM notifications n LEFT JOIN user_notification_read unr ON unr.notificationId = n.id AND unr.userId = ? WHERE (n.toEmail = ? OR n.toRole = ? OR n.fromEmail = ?) AND unr.id IS NULL'
      ).bind(user.id, user.email.toLowerCase(), role, user.email.toLowerCase()).first();
      return buildResponse({ unreadCount: Number(count?.total || 0) }, 200, createHeaders(origin));
    }
  }

  // Mark notification as read: POST /api/notifications/:id/read
  if (notificationId === 'read' && segments.length === 4 && segments[2] !== 'read' && segments[2] !== 'preferences' && segments[2] !== 'unread-count') {
    const targetNotificationId = segments[2];
    if (request.method === 'POST') {
      const existing = await queryRowById(env.KHUB_DB, 'notifications', targetNotificationId);
      if (!existing) return buildResponse({ message: 'Notification not found' }, 404, createHeaders(origin));
      const canModify = isStaff
        || String(existing.fromEmail || '').toLowerCase() === String(user.email).toLowerCase()
        || String(existing.toEmail || '').toLowerCase() === String(user.email).toLowerCase()
        || (!existing.toEmail && String(existing.toRole || '').toLowerCase() === role);
      if (!canModify) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
      const now = new Date().toISOString();
      await env.KHUB_DB.prepare(
        'INSERT OR REPLACE INTO user_notification_read (id, userId, notificationId, readAt) VALUES (?, ?, ?, ?)'
      ).bind(crypto.randomUUID(), user.id, targetNotificationId, now).run();
      return buildResponse({ ok: true }, 200, createHeaders(origin));
    }
  }

  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}
 
async function auditLog(env, user, action, resourceType, resourceId, metadata, request) {
  try {
    await env.KHUB_DB.prepare(
      `INSERT INTO audit_logs (id, actorId, actorEmail, actorRole, action, resourceType, resourceId, metadata, ipAddress, userAgent, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        crypto.randomUUID(),
        user?.id || null,
        user?.email || null,
        user?.role || null,
        action,
        resourceType,
        resourceId || null,
        metadata ? JSON.stringify(metadata) : null,
        request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || '',
        request.headers.get('User-Agent') || '',
        new Date().toISOString()
      )
      .run();
  } catch {
    // Audit logging must not fail the primary request
  }
}

async function handleApiSubscriptions(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const subscriptionId = segments[2];
  const role = normalizeRole(user.role);
  const isStaff = role === 'admin' || role === 'subadmin';
  if (request.method === 'GET' && url.pathname === '/api/subscriptions') {
    const all = await listSubscriptions(env.KHUB_DB);
    if (isStaff) {
      return buildResponse(all, 200, createHeaders(origin));
    }
    if (role === 'teacher') {
      const myCourses = await env.KHUB_DB.prepare('SELECT id FROM courses WHERE deletedAt IS NULL AND LOWER(author) = ?').bind(String(user.email).toLowerCase()).all();
      const myCourseIds = new Set((myCourses.results || []).map((r) => String(r.id)));
      return buildResponse(all.filter((s) => myCourseIds.has(String(s.courseId)) || String(s.userEmail).toLowerCase() === String(user.email).toLowerCase()), 200, createHeaders(origin));
    }
    return buildResponse(all.filter((s) => String(s.userEmail).toLowerCase() === String(user.email).toLowerCase()), 200, createHeaders(origin));
  }
  if (request.method === 'GET' && segments.length === 3 && subscriptionId) {
    const subscription = await querySubscriptionById(env.KHUB_DB, subscriptionId);
    if (!subscription) return buildResponse({ message: 'Subscription not found' }, 404, createHeaders(origin));
    if (!isStaff && String(subscription.userEmail).toLowerCase() !== String(user.email).toLowerCase()) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    return buildResponse(subscription, 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/subscriptions') {
    const body = await request.json().catch(() => ({}));
    const courseId = String(body.courseId || body.course_id || '');
    const targetEmail = normalizeEmail(body.userEmail || body.user_email) || String(user.email).toLowerCase();
    const plan = String(body.paymentPlan || body.payment_plan || 'full');
    const screenshotUrl = String(body.screenshotUrl || body.screenshot_url || '');
    if (!courseId) {
      return buildResponse({ message: 'courseId is required' }, 400, createHeaders(origin));
    }
    if (!['full', 'half'].includes(plan)) {
      return buildResponse({ message: 'paymentPlan must be full or half' }, 400, createHeaders(origin));
    }
    if (!isStaff && targetEmail !== String(user.email).toLowerCase()) {
      return buildResponse({ message: 'You can only subscribe with your own account' }, 403, createHeaders(origin));
    }
    const course = await queryCourseById(env.KHUB_DB, courseId);
    if (!course || (!course.published && !canPreviewCourse(user, course))) {
      return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    }
    const isFreeCourse = (Number(course.price) || 0) <= 0;
    if (!isStaff && !isFreeCourse && !screenshotUrl) {
      return buildResponse({ message: 'Payment proof is required' }, 400, createHeaders(origin));
    }
    const existingRows = await env.KHUB_DB.prepare('SELECT * FROM subscriptions WHERE userEmail = ? AND courseId = ? ORDER BY createdAt DESC LIMIT 1')
      .bind(targetEmail, courseId)
      .all();
    const existingRow = existingRows.results && existingRows.results[0];
    if (existingRow) {
      const existing = normalizeSubscription(existingRow);
      const payments = Array.isArray(existing.payments) ? existing.payments.map((payment) => ({ ...payment })) : [];
      const rejectedIndex = payments.findLastIndex
        ? payments.findLastIndex((payment) => payment.status === 'rejected')
        : payments.reduce((index, payment, i) => payment.status === 'rejected' ? i : index, -1);
      if (screenshotUrl && rejectedIndex >= 0) {
        payments[rejectedIndex] = {
          ...payments[rejectedIndex],
          paid: true,
          status: 'pending',
          screenshotUrl,
          reviewNote: null,
          reviewedAt: null,
          at: new Date().toISOString()
        };
        const updatedExisting = await updateSubscription(env.KHUB_DB, existing.id, { payments });
        return buildResponse({ ...normalizeSubscription(updatedExisting), message: 'Payment resubmitted. Awaiting admin review.' }, 200, createHeaders(origin));
      }
      if (screenshotUrl && payments.length > 0 && !payments[0].screenshotUrl) {
        payments[0] = { ...payments[0], screenshotUrl };
        const updatedExisting = await updateSubscription(env.KHUB_DB, existing.id, { payments });
        return buildResponse(normalizeSubscription(updatedExisting), 200, createHeaders(origin));
      }
      if (isFreeCourse && !existing.active) {
        const updatedExisting = await updateSubscription(env.KHUB_DB, existing.id, {
          active: true,
          paymentPlan: 'full',
          payments: [{ amount: 'full', paid: true, status: 'approved', at: new Date().toISOString() }]
        });
        return buildResponse({ ...normalizeSubscription(updatedExisting), message: 'Enrolled in free course.' }, 200, createHeaders(origin));
      }
      return buildResponse(existing, 200, createHeaders(origin));
    }
    const now = new Date().toISOString();
    const freeEnrollment = isFreeCourse;
    const firstPayment = freeEnrollment
      ? { amount: 'full', paid: true, status: 'approved', at: now }
      : { amount: plan === 'half' ? 'half' : 'full', paid: true, status: 'pending', at: now };
    if (screenshotUrl) firstPayment.screenshotUrl = screenshotUrl;
    const payments = (!freeEnrollment && plan === 'half')
      ? [firstPayment, { amount: 'half', paid: false, status: 'unpaid' }]
      : [firstPayment];
    const subscription = {
      id: crypto.randomUUID(),
      courseId,
      userEmail: targetEmail,
      paymentPlan: freeEnrollment ? 'full' : plan,
      payments,
      active: freeEnrollment,
      expiresAt: null,
      createdAt: now,
      updatedAt: now
    };
    await insertSubscription(env.KHUB_DB, subscription);
    await auditLog(env, user, 'subscription.create', 'subscription', subscription.id, {
      courseId,
      userEmail: targetEmail,
      paymentPlan: subscription.paymentPlan,
      freeEnrollment
    }, request);
    return buildResponse({
      ...normalizeSubscription(subscription),
      message: freeEnrollment ? 'Enrolled in free course.' : 'Subscription created. Awaiting admin approval.'
    }, 201, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname.endsWith('/pay')) {
    const subscription = await querySubscriptionById(env.KHUB_DB, subscriptionId);
    if (!subscription) return buildResponse({ message: 'Subscription not found' }, 404, createHeaders(origin));
    if (!isStaff && String(subscription.userEmail).toLowerCase() !== String(user.email).toLowerCase()) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const screenshotUrl = String(body.screenshotUrl || body.screenshot_url || '');
    if (!screenshotUrl) {
      return buildResponse({ message: 'Payment proof is required' }, 400, createHeaders(origin));
    }
    if (subscription.paymentPlan !== 'half' || !subscription.active) {
      return buildResponse({ message: 'An approved first installment is required before submitting the final installment' }, 400, createHeaders(origin));
    }
    const payments = Array.isArray(subscription.payments) ? subscription.payments.map((p) => ({ ...p })) : deserializePayments(subscription.payments);
    if (payments.some((payment) => payment.status === 'pending')) {
      return buildResponse({ message: 'A payment is already awaiting review' }, 400, createHeaders(origin));
    }
    const unpaid = payments.find((payment) => payment.paid === false);
    if (!unpaid) {
      return buildResponse({ message: 'No pending installment found' }, 400, createHeaders(origin));
    }
    unpaid.paid = true;
    unpaid.status = 'pending';
    unpaid.at = new Date().toISOString();
    if (screenshotUrl) unpaid.screenshotUrl = screenshotUrl;
    const updated = await updateSubscription(env.KHUB_DB, subscriptionId, { payments });
    await auditLog(env, user, 'subscription.pay', 'subscription', subscriptionId, {
      screenshotUrl,
    }, request);
    return buildResponse({ ...normalizeSubscription(updated), message: 'Final payment submitted. Awaiting admin approval.' }, 200, createHeaders(origin));
  }
  if (request.method === 'POST' && segments.length === 4 && segments[3] === 'reject') {
    if (!isStaff) return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    const subscription = await querySubscriptionById(env.KHUB_DB, subscriptionId);
    if (!subscription) return buildResponse({ message: 'Subscription not found' }, 404, createHeaders(origin));
    const body = await request.json().catch(() => ({}));
    const reason = String(body.reason || '').trim();
    if (!reason || reason.length > 500) {
      return buildResponse({ message: 'A rejection reason of at most 500 characters is required' }, 400, createHeaders(origin));
    }
    const payments = subscription.payments.map((payment) => ({ ...payment }));
    let pendingIndex = -1;
    for (let index = payments.length - 1; index >= 0; index -= 1) {
      if (payments[index].status === 'pending') {
        pendingIndex = index;
        break;
      }
    }
    if (pendingIndex < 0) return buildResponse({ message: 'No payment is awaiting review' }, 400, createHeaders(origin));
    payments[pendingIndex] = {
      ...payments[pendingIndex],
      status: 'rejected',
      reviewNote: reason,
      reviewedAt: new Date().toISOString()
    };
    const updated = await updateSubscription(env.KHUB_DB, subscriptionId, { payments });
    await auditLog(env, user, 'subscription.reject', 'subscription', subscriptionId, {
      reason,
    }, request);
    return buildResponse({ ...normalizeSubscription(updated), message: 'Payment rejected. The learner can submit new proof.' }, 200, createHeaders(origin));
  }
  if (request.method === 'PUT' && segments.length === 3 && subscriptionId) {
    if (!isStaff) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const subscription = await querySubscriptionById(env.KHUB_DB, subscriptionId);
    if (!subscription) return buildResponse({ message: 'Subscription not found' }, 404, createHeaders(origin));
    const patch = { active: typeof body.active === 'boolean' ? body.active : subscription.active };
    if (body.active === true) {
      patch.payments = subscription.payments.map((payment) =>
        payment.status === 'pending'
          ? { ...payment, status: 'approved', reviewedAt: new Date().toISOString(), reviewNote: null }
          : payment,
      );
    }
    if (typeof body.paymentPlan === 'string' && body.paymentPlan) patch.paymentPlan = body.paymentPlan;
    if (Array.isArray(body.payments)) patch.payments = body.payments;
    const updated = await updateSubscription(env.KHUB_DB, subscriptionId, patch);
    await auditLog(env, user, 'subscription.update', 'subscription', subscriptionId, {
      active: patch.active,
      paymentPlan: patch.paymentPlan,
    }, request);
    return buildResponse(normalizeSubscription(updated), 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

const UPLOAD_LIMITS = [
  { mime: 'application/pdf', maxSize: 100 * 1024 * 1024 },
  { mimePrefix: 'video/', maxSize: 500 * 1024 * 1024 },
  { mimePrefix: 'image/', maxSize: 10 * 1024 * 1024 },
];

function validateUpload(contentType, size) {
  if (!contentType) {
    return { ok: false, status: 400, message: 'Content type is required' };
  }

  let maxSize = null;
  for (const limit of UPLOAD_LIMITS) {
    const matches =
      (limit.mime && contentType === limit.mime) ||
      (limit.mimePrefix && contentType.startsWith(limit.mimePrefix));
    if (matches) {
      maxSize = limit.maxSize;
      break;
    }
  }

  if (maxSize === null) {
    return { ok: false, status: 400, message: 'Unsupported file type' };
  }

  if (size > maxSize) {
    const maxMB = Math.round(maxSize / (1024 * 1024));
    return {
      ok: false,
      status: 413,
      message: `File too large. Maximum size is ${maxMB} MB.`,
    };
  }

  return { ok: true };
}

async function handleApiWishlist(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const courseId = segments[segments.length - 1];

  if (request.method === 'GET' && url.pathname === '/api/wishlist') {
    const rows = await env.KHUB_DB.prepare(
      'SELECT w.id, w.userId, w.courseId, w.createdAt, c.title AS courseTitle, c.description AS courseDescription FROM wishlists w LEFT JOIN courses c ON c.id = w.courseId AND c.deletedAt IS NULL WHERE w.userId = ? ORDER BY w.createdAt DESC'
    ).bind(user.id).all();
    return buildResponse(rows.results || [], 200, createHeaders(origin));
  }

  if (request.method === 'POST' && url.pathname === '/api/wishlist') {
    const body = await request.json().catch(() => ({}));
    const targetCourseId = String(body.courseId || '');
    if (!targetCourseId) {
      return buildResponse({ message: 'courseId is required' }, 400, createHeaders(origin));
    }
    const course = await env.KHUB_DB.prepare('SELECT id FROM courses WHERE id = ? AND deletedAt IS NULL').bind(targetCourseId).first();
    if (!course) {
      return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    }
    const now = new Date().toISOString();
    await env.KHUB_DB.prepare(
      'INSERT OR IGNORE INTO wishlists (id, userId, courseId, createdAt) VALUES (?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), user.id, targetCourseId, now).run();
    return buildResponse({ userId: user.id, courseId: targetCourseId, createdAt: now }, 201, createHeaders(origin));
  }

  if (request.method === 'DELETE' && courseId && url.pathname.startsWith('/api/wishlist/')) {
    await env.KHUB_DB.prepare('DELETE FROM wishlists WHERE userId = ? AND courseId = ?').bind(user.id, courseId).run();
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }

  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiRecentlyViewed(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);

  if (request.method === 'GET' && url.pathname === '/api/recently-viewed') {
    const rows = await env.KHUB_DB.prepare(
      'SELECT rv.id, rv.userId, rv.courseId, rv.viewedAt, c.title AS courseTitle, c.description AS courseDescription FROM recently_viewed rv LEFT JOIN courses c ON c.id = rv.courseId AND c.deletedAt IS NULL WHERE rv.userId = ? ORDER BY rv.viewedAt DESC'
    ).bind(user.id).all();
    return buildResponse(rows.results || [], 200, createHeaders(origin));
  }

  if (request.method === 'POST' && url.pathname === '/api/recently-viewed') {
    const body = await request.json().catch(() => ({}));
    const courseId = String(body.courseId || '');
    if (!courseId) {
      return buildResponse({ message: 'courseId is required' }, 400, createHeaders(origin));
    }
    const course = await env.KHUB_DB.prepare('SELECT id FROM courses WHERE id = ? AND deletedAt IS NULL').bind(courseId).first();
    if (!course) {
      return buildResponse({ message: 'Course not found' }, 404, createHeaders(origin));
    }
    const now = new Date().toISOString();
    // Remove existing entry for this user+course, then insert new
    await env.KHUB_DB.prepare('DELETE FROM recently_viewed WHERE userId = ? AND courseId = ?').bind(user.id, courseId).run();
    await env.KHUB_DB.prepare(
      'INSERT INTO recently_viewed (id, userId, courseId, viewedAt) VALUES (?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), user.id, courseId, now).run();
    // Cap at 50 per user, delete oldest
    const rows = await env.KHUB_DB.prepare(
      'SELECT id FROM recently_viewed WHERE userId = ? ORDER BY viewedAt DESC'
    ).bind(user.id).all();
    if (rows.results && rows.results.length > 50) {
      const toDelete = rows.results.slice(50).map((r) => r.id);
      for (const id of toDelete) {
        await env.KHUB_DB.prepare('DELETE FROM recently_viewed WHERE id = ?').bind(id).run();
      }
    }
    return buildResponse({ userId: user.id, courseId, viewedAt: now }, 201, createHeaders(origin));
  }

  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiNotes(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const lessonId = segments[segments.length - 1];

  if (request.method === 'GET' && url.pathname.startsWith('/api/notes/') && lessonId) {
    const row = await env.KHUB_DB.prepare(
      'SELECT * FROM lesson_notes WHERE userId = ? AND lessonId = ?'
    ).bind(user.id, lessonId).first();
    return buildResponse(row || { content: '' }, 200, createHeaders(origin));
  }

  if (request.method === 'PUT' && url.pathname.startsWith('/api/notes/') && lessonId) {
    const body = await request.json().catch(() => ({}));
    const content = String(body.content || '');
    if (content.length > 10000) {
      return buildResponse({ message: 'Note content must be at most 10,000 characters' }, 400, createHeaders(origin));
    }
    const now = new Date().toISOString();
    await env.KHUB_DB.prepare(
      'INSERT OR REPLACE INTO lesson_notes (id, userId, lessonId, content, updatedAt) VALUES (COALESCE((SELECT id FROM lesson_notes WHERE userId = ? AND lessonId = ?), ?), ?, ?, ?, ?)'
    ).bind(user.id, lessonId, crypto.randomUUID(), user.id, lessonId, content, now).run();
    return buildResponse({ userId: user.id, lessonId, content, updatedAt: now }, 200, createHeaders(origin));
  }

  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiBookmarks(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const lessonId = segments[segments.length - 1];

  if (request.method === 'GET' && url.pathname === '/api/bookmarks') {
    const rows = await env.KHUB_DB.prepare(
      'SELECT lb.id, lb.userId, lb.lessonId, lb.createdAt, l.title AS lessonTitle, l.courseId FROM lesson_bookmarks lb LEFT JOIN lessons l ON l.id = lb.lessonId AND l.deletedAt IS NULL WHERE lb.userId = ? ORDER BY lb.createdAt DESC'
    ).bind(user.id).all();
    return buildResponse(rows.results || [], 200, createHeaders(origin));
  }

  if (request.method === 'POST' && url.pathname === '/api/bookmarks') {
    const body = await request.json().catch(() => ({}));
    const targetLessonId = String(body.lessonId || '');
    if (!targetLessonId) {
      return buildResponse({ message: 'lessonId is required' }, 400, createHeaders(origin));
    }
    const lesson = await env.KHUB_DB.prepare('SELECT id FROM lessons WHERE id = ? AND deletedAt IS NULL').bind(targetLessonId).first();
    if (!lesson) {
      return buildResponse({ message: 'Lesson not found' }, 404, createHeaders(origin));
    }
    const now = new Date().toISOString();
    await env.KHUB_DB.prepare(
      'INSERT OR IGNORE INTO lesson_bookmarks (id, userId, lessonId, createdAt) VALUES (?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), user.id, targetLessonId, now).run();
    return buildResponse({ userId: user.id, lessonId: targetLessonId, createdAt: now }, 201, createHeaders(origin));
  }

  if (request.method === 'DELETE' && lessonId && url.pathname.startsWith('/api/bookmarks/')) {
    await env.KHUB_DB.prepare('DELETE FROM lesson_bookmarks WHERE userId = ? AND lessonId = ?').bind(user.id, lessonId).run();
    return buildResponse({ ok: true }, 200, createHeaders(origin));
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
    if (env.KHUB_UPLOADS) {
      for (const upload of await listUploads(env.KHUB_DB)) {
        await deleteR2Object(env, upload);
      }
    }
    await clearAllUploads(env.KHUB_DB);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && url.pathname === '/api/uploads/clear') {
    if (!isAuthorized(user, ['admin'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    if (env.KHUB_UPLOADS) {
      for (const upload of await listUploads(env.KHUB_DB)) {
        await deleteR2Object(env, upload);
      }
    }
    await clearAllUploads(env.KHUB_DB);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && segments.length === 3 && uploadId) {
    if (!isAuthorized(user, ['admin', 'sub-admin'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const existing = await queryUploadByFilename(env.KHUB_DB, uploadId);
    await deleteUpload(env.KHUB_DB, uploadId);
    await deleteR2Object(env, existing);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/uploads/pdf') {
    if (!isAuthorized(user, ['admin', 'subadmin', 'teacher'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const formData = await request.formData().catch(() => null);
    const file = formData && formData.get('pdf');
    if (!file || typeof file === 'string') {
      return buildResponse({ message: 'PDF upload required' }, 400, createHeaders(origin));
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = file.type || 'application/pdf';
    const pdfValidation = validateUpload(contentType, bytes.byteLength);
    if (!pdfValidation.ok) {
      return buildResponse({ message: pdfValidation.message }, pdfValidation.status, createHeaders(origin));
    }
    const key = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`;
    if (env.KHUB_UPLOADS) {
      await env.KHUB_UPLOADS.put(key, bytes, { httpMetadata: { contentType } });
    }
    const upload = {
      id: crypto.randomUUID(),
      filename: key,
      originalName: file.name,
      contentType,
      url: env.KHUB_UPLOADS ? `${new URL(request.url).origin}/r2/${key}` : null,
      size: bytes.byteLength,
      key,
      createdAt: new Date().toISOString()
    };
    await insertUpload(env.KHUB_DB, upload);
    return buildResponse(upload, 201, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/uploads') {
    const params = url.searchParams;
    const rawKey = params.get('key');
    const original = params.get('original');
      if (rawKey) {
        if (!isAuthorized(user, ['admin', 'subadmin', 'teacher', 'user'])) {
          return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
        }
      const bytes = new Uint8Array(await request.arrayBuffer());
      const contentType = request.headers.get('Content-Type') || 'application/octet-stream';
      const rawValidation = validateUpload(contentType, bytes.byteLength);
      if (!rawValidation.ok) {
        return buildResponse({ message: rawValidation.message }, rawValidation.status, createHeaders(origin));
      }
      if (env.KHUB_UPLOADS) {
        await env.KHUB_UPLOADS.put(rawKey, bytes, { httpMetadata: { contentType } });
      }
      const upload = {
        id: crypto.randomUUID(),
        filename: rawKey,
        originalName: original || rawKey,
        contentType,
        url: env.KHUB_UPLOADS ? `${new URL(request.url).origin}/r2/${rawKey}` : `data:${contentType};base64,${base64Encode(bytes)}`,
        size: bytes.byteLength,
        key: rawKey,
        createdAt: new Date().toISOString()
      };
      await insertUpload(env.KHUB_DB, upload);
      return buildResponse(upload, 201, createHeaders(origin));
    }
    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file === 'string') {
      return buildResponse({ message: 'File upload required' }, 400, createHeaders(origin));
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = file.type || 'application/octet-stream';
    const formValidation = validateUpload(contentType, bytes.byteLength);
    if (!formValidation.ok) {
      return buildResponse({ message: formValidation.message }, formValidation.status, createHeaders(origin));
    }
    const filename = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`;
    let url;
    if (env.KHUB_UPLOADS) {
      await env.KHUB_UPLOADS.put(filename, bytes, { httpMetadata: { contentType } });
      url = `${new URL(request.url).origin}/r2/${filename}`;
    } else {
      url = `data:${contentType};base64,${base64Encode(bytes)}`;
    }
    const upload = {
      id: crypto.randomUUID(),
      filename,
      originalName: file.name,
      contentType,
      url,
      createdAt: new Date().toISOString()
    };
    await insertUpload(env.KHUB_DB, upload);
    return buildResponse(upload, 201, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}
 
async function handleApiReviews(request, env, origin, user) {
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const reviewId = segments[2];
  if (request.method === 'GET' && url.pathname === '/api/reviews') {
    const courseId = url.searchParams.get('course_id') || url.searchParams.get('courseId');
    return buildResponse(await listReviews(env.KHUB_DB, courseId), 200, createHeaders(origin));
  }
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/reviews') {
    const body = await request.json().catch(() => ({}));
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 0)));
    const comment = String(body.comment || '').trim();
    if (!rating) {
      return buildResponse({ message: 'Rating between 1 and 5 is required' }, 400, createHeaders(origin));
    }
    if (!comment) {
      return buildResponse({ message: 'Comment is required' }, 400, createHeaders(origin));
    }
    const now = new Date().toISOString();

    // Verify purchase: only enrolled/active subscribers get verifiedPurchase=1
    let verifiedPurchase = 0;
    if (review.courseId) {
      const access = await getAccessLevel(env.KHUB_DB, user, review.courseId);
      if (access.level === 'full' || access.level === 'half') {
        verifiedPurchase = 1;
      }
    }

    const review = {
      id: crypto.randomUUID(),
      courseId: body.courseId || body.course_id ? String(body.courseId || body.course_id) : null,
      userId: user.id,
      userEmail: user.email,
      username: user.username || user.name || user.email,
      rating,
      comment,
      verifiedPurchase,
      createdAt: now,
      updatedAt: now
    };
    await insertReview(env.KHUB_DB, review);
    return buildResponse(normalizeReview(review), 201, createHeaders(origin));
  }
  if (request.method === 'PUT' && reviewId) {
    const existing = await queryReviewById(env.KHUB_DB, reviewId);
    if (!existing) return buildResponse({ message: 'Review not found' }, 404, createHeaders(origin));
    const isOwner = String(existing.userEmail).toLowerCase() === String(user.email).toLowerCase() || existing.userId === user.id;
    if (!isOwner && !isAuthorized(user, ['admin', 'subadmin'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    const body = await request.json().catch(() => ({}));
    const updated = await updateReviewRow(env.KHUB_DB, reviewId, body);
    return buildResponse(updated, 200, createHeaders(origin));
  }
  if (request.method === 'DELETE' && reviewId) {
    const existing = await queryReviewById(env.KHUB_DB, reviewId);
    if (!existing) return buildResponse({ message: 'Review not found' }, 404, createHeaders(origin));
    const isOwner = String(existing.userEmail).toLowerCase() === String(user.email).toLowerCase() || existing.userId === user.id;
    if (!isOwner && !isAuthorized(user, ['admin', 'subadmin'])) {
      return buildResponse({ message: 'Forbidden' }, 403, createHeaders(origin));
    }
    await softDeleteRowById(env.KHUB_DB, 'reviews', reviewId);
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function updateUserStreak(db, userId, activityDate) {
  const activityDay = activityDate.slice(0, 10);
  const existing = await db.prepare('SELECT * FROM user_streaks WHERE userId = ?').bind(userId).first();
  const now = new Date().toISOString();

  if (!existing) {
    await db.prepare(
      'INSERT INTO user_streaks (id, userId, currentStreak, longestStreak, lastActivityDate, updatedAt) VALUES (?, ?, 1, 1, ?, ?)'
    ).bind(crypto.randomUUID(), userId, activityDay, now).run();
    return { currentStreak: 1, longestStreak: 1 };
  }

  let currentStreak = Number(existing.currentStreak || 0);
  let longestStreak = Number(existing.longestStreak || 0);
  const lastActivity = existing.lastActivityDate ? existing.lastActivityDate.slice(0, 10) : null;

  if (lastActivity === activityDay) {
    // Same day, no streak change
    return { currentStreak, longestStreak };
  }

  const lastDate = lastActivity ? new Date(lastActivity) : null;
  const activityDateObj = new Date(activityDay);
  const diffDays = lastDate ? Math.ceil((activityDateObj - lastDate) / (1000 * 60 * 60 * 24)) : 1;

  if (diffDays === 1) {
    currentStreak += 1;
  } else if (diffDays > 1) {
    currentStreak = 1;
  }

  if (currentStreak > longestStreak) {
    longestStreak = currentStreak;
  }

  await db.prepare(
    'UPDATE user_streaks SET currentStreak = ?, longestStreak = ?, lastActivityDate = ?, updatedAt = ? WHERE userId = ?'
  ).bind(currentStreak, longestStreak, activityDay, now, userId).run();

  return { currentStreak, longestStreak };
}

async function handleApiRecommendations(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  if (request.method !== 'GET') {
    return buildResponse({ message: 'Method not allowed' }, 405, createHeaders(origin));
  }

  // Get categories of courses the user has completed or is enrolled in
  const completedRows = await env.KHUB_DB.prepare(
    `SELECT DISTINCT c.categoryId FROM lesson_progress lp
     JOIN lessons l ON l.id = lp.lessonId AND l.deletedAt IS NULL
     JOIN courses c ON c.id = l.courseId AND c.deletedAt IS NULL
     WHERE lp.userId = ? AND c.categoryId IS NOT NULL`
  ).bind(user.id).all();

  const enrolledRows = await env.KHUB_DB.prepare(
    `SELECT DISTINCT c.categoryId FROM subscriptions s
     JOIN courses c ON c.id = s.courseId AND c.deletedAt IS NULL
     WHERE s.userEmail = ? AND c.categoryId IS NOT NULL`
  ).bind(user.email).all();

  const categoryIds = new Set();
  (completedRows.results || []).forEach((r) => { if (r.categoryId) categoryIds.add(r.categoryId); });
  (enrolledRows.results || []).forEach((r) => { if (r.categoryId) categoryIds.add(r.categoryId); });

  // Get enrolled course IDs to exclude
  const enrolledCourseRows = await env.KHUB_DB.prepare(
    'SELECT courseId FROM subscriptions WHERE userEmail = ?'
  ).bind(user.email).all();
  const enrolledCourseIds = new Set((enrolledCourseRows.results || []).map((r) => r.courseId));

  // Recommend courses in the same categories that the user hasn't enrolled in
  let recommendations = [];
  if (categoryIds.size > 0) {
    const catList = Array.from(categoryIds);
    const placeholders = catList.map(() => '?').join(',');
    const rows = await env.KHUB_DB.prepare(
      `SELECT c.id, c.title, c.description, c.price, c.cover, c.level, c.durationHours,
              c.categoryId, c.instructorId,
              AVG(r.rating) AS averageRating, COUNT(r.id) AS reviewCount
       FROM courses c
       LEFT JOIN reviews r ON r.courseId = c.id AND r.deletedAt IS NULL
       WHERE c.deletedAt IS NULL AND c.published = 1 AND c.categoryId IN (${placeholders})
       GROUP BY c.id
       ORDER BY averageRating DESC, reviewCount DESC
       LIMIT 10`
    ).bind(...catList).all();

    recommendations = (rows.results || []).map((row) => ({
      ...row,
      averageRating: Number(row.averageRating) || 0,
      reviewCount: Number(row.reviewCount) || 0,
    })).filter((c) => !enrolledCourseIds.has(c.id));
  }

  // Fallback: popular courses if no category-based recommendations
  if (recommendations.length === 0) {
    const rows = await env.KHUB_DB.prepare(
      `SELECT c.id, c.title, c.description, c.price, c.cover, c.level, c.durationHours,
              c.categoryId, c.instructorId,
              0 AS averageRating, 0 AS reviewCount
       FROM courses c
       WHERE c.deletedAt IS NULL AND c.published = 1
       ORDER BY c.createdAt DESC
       LIMIT 10`
    ).all();
    recommendations = rows.results || [];
  }

  return buildResponse(recommendations, 200, createHeaders(origin));
}

async function handleApiStreaks(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname === '/api/streaks') {
    const row = await env.KHUB_DB.prepare('SELECT currentStreak, longestStreak, lastActivityDate FROM user_streaks WHERE userId = ?').bind(user.id).first();
    return buildResponse(row || { currentStreak: 0, longestStreak: 0, lastActivityDate: null }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleApiProgress(request, env, origin, user) {
  if (!user) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname === '/api/progress') {
    const courseId = url.searchParams.get('courseId');
    const rows = await listProgressForUser(env.KHUB_DB, user.id, courseId);
    return buildResponse(rows, 200, createHeaders(origin));
  }
  if (request.method === 'POST' && url.pathname === '/api/progress') {
    const body = await request.json().catch(() => ({}));
    const lessonId = String(body.lessonId || body.lesson_id || '');
    if (!lessonId) {
      return buildResponse({ message: 'lessonId is required' }, 400, createHeaders(origin));
    }
    const lessonRow = await db_findLesson(env.KHUB_DB, lessonId);
    if (!lessonRow) return buildResponse({ message: 'Lesson not found' }, 404, createHeaders(origin));
    const now = new Date().toISOString();
    const positionSeconds = Number(body.positionSeconds || 0);
    const durationSeconds = Number(body.durationSeconds || 0);
    const entry = await upsertLessonProgress(env.KHUB_DB, {
      userId: user.id,
      courseId: lessonRow.courseId ?? lessonRow.course_id,
      lessonId,
      completedAt: now,
      positionSeconds,
      durationSeconds,
    });
    await updateUserStreak(env.KHUB_DB, user.id, now);
    return buildResponse(entry, 201, createHeaders(origin));
  }
  if (request.method === 'DELETE' && url.pathname === '/api/progress') {
    const lessonId = url.searchParams.get('lessonId');
    if (!lessonId) return buildResponse({ message: 'lessonId is required' }, 400, createHeaders(origin));
    await env.KHUB_DB.prepare('DELETE FROM lesson_progress WHERE userId = ? AND lessonId = ?').bind(user.id, lessonId).run();
    return buildResponse({ ok: true }, 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function db_findLesson(db, lessonId) {
  return db.prepare('SELECT * FROM lessons WHERE id = ? AND deletedAt IS NULL').bind(lessonId).first();
}

async function handlePasswordResetRequest(request, env, origin) {
  const config = getConfig(env);
  if (await isRateLimited(env.KHUB_DB, request, config, 'AUTH_PASSWORD_RESET_RATE_LIMIT')) {
    return buildResponse({ message: 'Too many requests. Please try again later.' }, 429, createHeaders(origin));
  }
  if (!env.EMAIL || !env.PASSWORD_RESET_FROM) {
    console.error('Password reset email service is not configured');
    return buildResponse(
      { message: 'Password recovery is temporarily unavailable. Please contact support.' },
      503,
      createHeaders(origin),
    );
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
  const tokenRow = {
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash: await hashToken(token),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60).toISOString(),
    usedAt: null,
    createdAt: new Date().toISOString()
  };
  await insertTokenRow(env.KHUB_DB, 'password_reset_tokens', tokenRow);

  try {
    const resetUrl = new URL('/reset-password', config.frontendUrl);
    resetUrl.searchParams.set('token', token);
    await env.EMAIL.send({
      to: email,
      from: { email: env.PASSWORD_RESET_FROM, name: 'K-Hub' },
      subject: 'Reset your K-Hub password',
      text: `Use this link within one hour to reset your K-Hub password: ${resetUrl.toString()}`,
      html: `<p>We received a request to reset your K-Hub password.</p><p><a href="${resetUrl.toString()}">Reset your password</a></p><p>This link expires in one hour. If you did not request this, you can ignore this email.</p>`,
    });
  } catch (error) {
    console.error('Password reset email delivery failed', error?.code || error?.message || 'Unknown email error');
    await env.KHUB_DB.prepare('DELETE FROM password_reset_tokens WHERE id = ?').bind(tokenRow.id).run();
    return buildResponse(
      { message: 'Password recovery is temporarily unavailable. Please contact support.' },
      503,
      createHeaders(origin),
    );
  }
  return buildResponse(generic, 200, createHeaders(origin));
}

async function handlePasswordResetConfirm(request, env, origin) {
  const config = getConfig(env);
  if (await isRateLimited(env.KHUB_DB, request, config, 'AUTH_PASSWORD_RESET_CONFIRM_RATE_LIMIT')) {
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

async function handleChangePassword(request, env, origin) {
  const config = getConfig(env);
  if (isRateLimited(request, config, 'AUTH_PASSWORD_RESET_CONFIRM_RATE_LIMIT')) {
    return buildResponse({ message: 'Too many requests. Please try again later.' }, 429, createHeaders(origin));
  }
  const currentUser = await authenticateAccessToken(request, env);
  if (!currentUser) {
    return buildResponse({ message: 'Authentication required' }, 401, createHeaders(origin));
  }
  const body = await request.json().catch(() => ({}));
  const currentPassword = String(body.currentPassword || '');
  const newPassword = String(body.newPassword || '');
  if (!currentPassword || !newPassword) {
    return buildResponse({ message: 'Current and new password are required' }, 400, createHeaders(origin));
  }
  if (
    newPassword.length < 12 ||
    !/[a-z]/.test(newPassword) ||
    !/[A-Z]/.test(newPassword) ||
    !/[0-9]/.test(newPassword) ||
    !/[^A-Za-z0-9]/.test(newPassword)
  ) {
    return buildResponse(
      { message: 'New password must be at least 12 characters and include lower/upper case, a number, and a special character' },
      400,
      createHeaders(origin),
    );
  }
  const user = await queryUserById(env.KHUB_DB, currentUser.id);
  if (!user) {
    return buildResponse({ message: 'Account not found' }, 404, createHeaders(origin));
  }
  const ok = await comparePassword(currentPassword, user.passwordHash);
  if (!ok) {
    return buildResponse({ message: 'Current password is incorrect' }, 400, createHeaders(origin));
  }
  const hashedPassword = await hashPassword(newPassword, config.bcryptRounds);
  await updateUserPassword(env.KHUB_DB, user.id, hashedPassword);
  await revokeUserRefreshSessions(env.KHUB_DB, user.id);
  return buildResponse({ message: 'Password changed successfully' }, 200, createHeaders(origin));
}

async function handleEmailVerificationResend(request, env, origin) {
  const config = getConfig(env);
  if (await isRateLimited(env.KHUB_DB, request, config, 'AUTH_EMAIL_VERIFICATION_RATE_LIMIT')) {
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
  if (await isRateLimited(env.KHUB_DB, request, config, 'AUTH_EMAIL_VERIFICATION_RATE_LIMIT')) {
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

async function handleApiBlog(request, env, origin) {
  if (request.method === 'GET') {
    return buildResponse(await listBlogPosts(env.KHUB_DB), 200, createHeaders(origin));
  }
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleRequest(request, env) {
  // Preflight must not depend on auth secrets: a missing JWT secret would
  // otherwise turn every credentialed login into a 500 before the browser
  // can even send the POST.
  if (request.method === 'OPTIONS') {
    const requestOrigin = request.headers.get('Origin');
    const origins = getCorsOrigins(env);
    const allowed = requestOrigin && (!origins.length || origins.includes(requestOrigin));
    return new Response(null, { status: 204, headers: createHeaders(allowed ? requestOrigin : null) });
  }

  const config = getConfig(env);
  const origin = getAllowedOrigin(request, config);

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');

  if (path === '/auth/register' && request.method === 'POST') {
    return handleRegister(request, env, origin);
  }
  if (path === '/auth/signup' && request.method === 'POST') {
    return handleRegister(request, env, origin);
  }
  if (path === '/auth/login' && request.method === 'POST') {
    return handleLogin(request, env, origin);
  }
  if (path === '/auth/signin' && request.method === 'POST') {
    return handleLogin(request, env, origin);
  }
  if (path === '/auth/create-admin' && request.method === 'POST') {
    return handleCreateAccount(request, env, origin, 'admin');
  }
  if (path === '/auth/create-subadmin' && request.method === 'POST') {
    return handleCreateAccount(request, env, origin, 'subadmin');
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
  if (path === '/auth/change-password' && request.method === 'POST') {
    return handleChangePassword(request, env, origin);
  }
  if (path === '/auth/email-verification/resend' && request.method === 'POST') {
    return handleEmailVerificationResend(request, env, origin);
  }
  if (path === '/auth/email-verification/confirm' && request.method === 'POST') {
    return handleEmailVerificationConfirm(request, env, origin);
  }

  if (path.startsWith('/r2/') && request.method === 'GET') {
    return handleR2Get(request, env, origin);
  }

  if (path.startsWith('/api/')) {
    const user = await authenticateOptional(request, env);
    if (path.match(/\/api\/courses\/[^/]+\/announcements/)) {
      return handleApiCourseAnnouncements(request, env, origin, user);
    }
    if (path === '/api/courses' || path.startsWith('/api/courses/')) {
      if (path.includes('/lessons') || path.includes('/videos')) {
        return handleApiLessons(request, env, origin, user);
      }
      if (path.match(/\/api\/courses\/[^/]+\/questions$/)) {
        return handleApiCourseQA(request, env, origin, user);
      }
      return handleApiCourses(request, env, origin, user);
    }
    if (path.match(/\/api\/questions\/[^/]+\/answers$/)) {
      return handleApiCourseQA(request, env, origin, user);
    }
    if (path.match(/\/api\/answers\/[^/]+\/accept$/)) {
      return handleApiCourseQA(request, env, origin, user);
    }
    if (path.startsWith('/api/courses/') && (path.endsWith('/lessons') || path.includes('/lessons/') || path.endsWith('/videos'))) {
      return handleApiLessons(request, env, origin, user);
    }
    if (path === '/api/lessons' || path.startsWith('/api/lessons/')) {
      return handleApiLessons(request, env, origin, user);
    }
    if (path === '/api/stats') {
      return handleApiStats(request, env, origin, user);
    }
    if (path === '/api/reviews' || path.startsWith('/api/reviews/')) {
      return handleApiReviews(request, env, origin, user);
    }
    if (path === '/api/progress') {
      return handleApiProgress(request, env, origin, user);
    }
    if (path === '/api/streaks') {
      return handleApiStreaks(request, env, origin, user);
    }
    if (path === '/api/recommendations') {
      return handleApiRecommendations(request, env, origin, user);
    }
    if (path === '/api/news' || path.startsWith('/api/news/')) {
      return handleApiNews(request, env, origin, user);
    }
    if (path === '/api/categories') {
      return handleApiCategories(request, env, origin, user);
    }
    if (path === '/api/bundles') {
      return handleApiBundles(request, env, origin, user);
    }
    if (path === '/api/settings' || path.startsWith('/api/settings/')) {
      return handleApiSettings(request, env, origin, user);
    }
    if (path === '/api/support') {
      return handleApiSupport(request, env, origin, user);
    }
    if (path === '/api/teachers' || path.startsWith('/api/teachers/')) {
      return handleApiTeachers(request, env, origin, user);
    }
    if (path === '/api/teacher/analytics' || path.match(/\/api\/teacher\/courses\/[^/]+\/analytics$/)) {
      return handleApiTeacherAnalytics(request, env, origin, user);
    }
    if (path.match(/\/api\/teacher\/courses\/[^/]+\/students\/?$/)) {
      return handleApiTeacherStudents(request, env, origin, user);
    }
    if (path.match(/\/api\/teacher\/courses\/[^/]+\/students\/[^/]+\/progress$/)) {
      return handleApiTeacherStudents(request, env, origin, user);
    }
    if (path.match(/\/api\/assignments\/[^/]+\/submit$/)) {
      return handleApiAssignmentSubmissions(request, env, origin, user);
    }
    if (path.match(/\/api\/assignments\/[^/]+\/submissions$/)) {
      return handleApiAssignmentSubmissions(request, env, origin, user);
    }
    if (path === '/api/assignments' || path.startsWith('/api/assignments/')) {
      return handleApiAssignments(request, env, origin, user);
    }
    if (path === '/api/submissions' || path.startsWith('/api/submissions/')) {
      return handleApiAssignmentSubmissions(request, env, origin, user);
    }
    if (path === '/api/quizzes' || path.startsWith('/api/quizzes/')) {
      return handleApiQuizzes(request, env, origin, user);
    }
    if (path.match(/\/api\/courses\/[^/]+\/announcements\/?$/)) {
      return handleApiCourseAnnouncements(request, env, origin, user);
    }
    if (path === '/api/teacher/calendar' || path.startsWith('/api/teacher/calendar/')) {
      return handleApiTeachingCalendar(request, env, origin, user);
    }
    if (path.match(/\/api\/reviews\/[^/]+\/response$/)) {
      return handleApiReviewResponse(request, env, origin, user);
    }
    if (path === '/api/notifications' || path.startsWith('/api/notifications/')) {
      return handleApiNotifications(request, env, origin, user);
    }
    if (path === '/api/subscriptions' || path.startsWith('/api/subscriptions/')) {
      return handleApiSubscriptions(request, env, origin, user);
    }
    if (path === '/api/bookmarks' || path.startsWith('/api/bookmarks/')) {
      return handleApiBookmarks(request, env, origin, user);
    }
    if (path === '/api/notes' || path.startsWith('/api/notes/')) {
      return handleApiNotes(request, env, origin, user);
    }
    if (path === '/api/recently-viewed') {
      return handleApiRecentlyViewed(request, env, origin, user);
    }
    if (path === '/api/wishlist' || path.startsWith('/api/wishlist/')) {
      return handleApiWishlist(request, env, origin, user);
    }
    if (path === '/api/uploads' || path.startsWith('/api/uploads/')) {
      return handleApiUploads(request, env, origin, user);
    }
    if (env.LEGACY_BACKEND_URL) {
      return proxyToLegacyBackend(request, env, origin);
    }
    return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
  }

  if (path === '/blog' && request.method === 'GET') {
    return handleApiBlog(request, env, origin);
  }
  if (path.startsWith('/blog/') && request.method === 'GET') {
    let postId;
    try {
      postId = decodeURIComponent(path.slice('/blog/'.length));
    } catch {
      return buildResponse({ message: 'Invalid article URL' }, 400, createHeaders(origin));
    }
    if (!postId || postId.includes('/')) {
      return buildResponse({ message: 'Article not found' }, 404, createHeaders(origin));
    }
    const post = await getBlogPost(env.KHUB_DB, postId);
    if (!post) return buildResponse({ message: 'Article not found' }, 404, createHeaders(origin));
    return buildResponse(post, 200, createHeaders(origin));
  }
  if (path === '/admin/users' || path.startsWith('/admin/')) {
    return handleAdminUsers(request, env, origin, await authenticateOptional(request, env));
  }
 
  return buildResponse({ message: 'Not found' }, 404, createHeaders(origin));
}

async function handleReviewsWebSocket(request, env) {
  if (!env.KHUB_DB) {
    return buildResponse({ message: 'Not found' }, 404);
  }
  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];
  server.accept();

  let closed = false;
  let lastPayload = '';

  const push = async () => {
    if (closed || server.readyState !== 1) return;
    try {
      const reviews = await listReviews(env.KHUB_DB);
      const payload = JSON.stringify({ type: 'reviews', data: (reviews || []).slice(0, 12) });
      if (payload !== lastPayload) {
        lastPayload = payload;
        server.send(payload);
      } else {
        server.send(JSON.stringify({ type: 'ping' }));
      }
    } catch {
      /* transient DB error — retry next tick */
    }
  };

  push();
  const interval = setInterval(push, 15000);

  server.addEventListener('message', (event) => {
    if (event.data === 'ping') {
      try { server.send('pong'); } catch { /* ignore */ }
    }
  });
  server.addEventListener('close', () => {
    closed = true;
    clearInterval(interval);
  });
  server.addEventListener('error', () => {
    closed = true;
    clearInterval(interval);
  });

  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if ((url.pathname === '/health' || url.pathname === '/health/') && request.method === 'GET') {
      return buildResponse({ status: 'ok', service: 'khub-api', time: new Date().toISOString() }, 200);
    }
    if (url.pathname === '/ws/reviews') {
      return handleReviewsWebSocket(request, env);
    }
    return handleRequest(request, env);
  }
};
