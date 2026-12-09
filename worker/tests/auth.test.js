import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createJwtToken,
  verifyJwtToken,
  hashPassword,
  comparePassword,
  normalizeRole,
  parseExpiresIn,
  sanitizeUser,
  buildJwtPayload,
} from '../src/auth.js';

const JWT_SECRET = 'test-secret-key-for-unit-tests';
const JWT_REFRESH_SECRET = 'test-refresh-secret-key-for-unit-tests';

test('auth helpers are exported and callable', () => {
  assert.equal(typeof createJwtToken, 'function');
  assert.equal(typeof verifyJwtToken, 'function');
  assert.equal(typeof hashPassword, 'function');
  assert.equal(typeof comparePassword, 'function');
  assert.equal(typeof normalizeRole, 'function');
  assert.equal(typeof parseExpiresIn, 'function');
  assert.equal(typeof sanitizeUser, 'function');
});

test('normalizeRole maps roles correctly', () => {
  assert.equal(normalizeRole('sub-admin'), 'subadmin');
  assert.equal(normalizeRole('admin'), 'admin');
  assert.equal(normalizeRole('teacher'), 'teacher');
  assert.equal(normalizeRole('user'), 'user');
  assert.equal(normalizeRole(null), 'user');
  assert.equal(normalizeRole(undefined), 'user');
});

test('parseExpiresIn parses duration strings', () => {
  assert.equal(parseExpiresIn('15m'), 15 * 60 * 1000);
  assert.equal(parseExpiresIn('7d'), 7 * 24 * 60 * 60 * 1000);
  assert.equal(parseExpiresIn('24h'), 24 * 60 * 60 * 1000);
  assert.equal(parseExpiresIn('30s'), 30 * 1000);
  assert.equal(parseExpiresIn(''), 0);
  assert.equal(parseExpiresIn(null), 0);
});

test('hashPassword and comparePassword work together', async () => {
  const hash = await hashPassword('TestPassword123!', 4);
  assert.equal(typeof hash, 'string');
  assert.ok(hash.length > 0, 'hash should not be empty');
  const match = await comparePassword('TestPassword123!', hash);
  assert.equal(match, true);
  const noMatch = await comparePassword('WrongPassword!', hash);
  assert.equal(noMatch, false);
});

test('createJwtToken and verifyJwtToken round-trip', async () => {
  const token = await createJwtToken(
    { sub: 'user-1', email: 'test@khub.test', role: 'user', tokenUse: 'access', iat: 1000, exp: 9999999999 },
    JWT_SECRET
  );
  assert.equal(typeof token, 'string');
  assert.ok(token.includes('.'));

  const decoded = await verifyJwtToken(token, JWT_SECRET);
  assert.equal(decoded.sub, 'user-1');
  assert.equal(decoded.email, 'test@khub.test');
  assert.equal(decoded.role, 'user');
  assert.equal(decoded.tokenUse, 'access');
});

test('buildJwtPayload gives same-second token issuances unique identifiers', () => {
  const originalNow = Date.now;
  Date.now = () => 1_767_000_000_000;

  try {
    const user = { id: 'user-1', email: 'test@khub.test', role: 'user' };
    const first = buildJwtPayload(user, 'refresh', '7d');
    const second = buildJwtPayload(user, 'refresh', '7d');

    assert.equal(first.iat, second.iat);
    assert.notEqual(first.jti, second.jti);
  } finally {
    Date.now = originalNow;
  }
});

test('verifyJwtToken rejects wrong secret', async () => {
  const token = await createJwtToken(
    { sub: 'user-1', tokenUse: 'access', iat: 1000, exp: 9999999999 },
    JWT_SECRET
  );
  let error = null;
  try {
    await verifyJwtToken(token, 'wrong-secret');
  } catch (err) {
    error = err;
  }
  assert.ok(error, 'should throw on wrong secret');
});

test('verifyJwtToken rejects expired token', async () => {
  const token = await createJwtToken(
    { sub: 'user-1', tokenUse: 'access', iat: 1000, exp: 1 },
    JWT_SECRET
  );
  let error = null;
  try {
    await verifyJwtToken(token, JWT_SECRET);
  } catch (err) {
    error = err;
  }
  assert.ok(error, 'should throw on expired token');
});

test('sanitizeUser removes passwordHash', () => {
  const user = {
    id: 'user-1',
    email: 'test@khub.test',
    passwordHash: 'hashed-password',
    role: 'admin',
  };
  const sanitized = sanitizeUser(user);
  assert.equal(sanitized.passwordHash, undefined);
  assert.equal(sanitized.password, undefined);
  assert.equal(sanitized.email, 'test@khub.test');
  assert.equal(sanitized.role, 'admin');
});

test('sanitizeUser returns null for null input', () => {
  assert.equal(sanitizeUser(null), null);
  assert.equal(sanitizeUser(undefined), null);
});
