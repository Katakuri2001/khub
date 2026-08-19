import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildJwtPayload,
  comparePassword,
  createJwtToken,
  hashPassword,
  hashToken,
  isPasswordStrong,
  normalizeEmail,
  sanitizeUser,
  verifyJwtToken
} from '../src/utils/auth.js';
import { checkRole } from '../src/middleware.js';

test('normalizes email and validates strong passwords', () => {
  assert.equal(normalizeEmail('  User@Example.com  '), 'user@example.com');
  assert.equal(isPasswordStrong('Password123!'), true);
  assert.equal(isPasswordStrong('password123'), false);
});

test('hashes and compares passwords securely', async () => {
  const hash = await hashPassword('StrongPassword123!');
  assert.equal(typeof hash, 'string');
  assert.equal(hash.length > 20, true);
  assert.equal(await comparePassword('StrongPassword123!', hash), true);
  assert.equal(await comparePassword('WrongPassword123!', hash), false);
});

test('creates and verifies JWT tokens with separate claims', () => {
  const payload = buildJwtPayload({ _id: 'abc123', email: 'teacher@example.com', role: 'teacher' }, 'access');
  const token = createJwtToken(payload, 'test-secret', '15m');
  const verified = verifyJwtToken(token, 'test-secret');

  assert.equal(verified.sub, 'abc123');
  assert.equal(verified.role, 'teacher');
  assert.equal(verified.tokenUse, 'access');
});

test('hashes tokens and strips secure fields from the user payload', () => {
  const token = 'example-token';
  const hashed = hashToken(token);
  assert.equal(typeof hashed, 'string');
  assert.notEqual(hashed, token);

  const user = sanitizeUser({
    _id: 'abc123',
    email: 'hello@example.com',
    password: 'secret',
    passwordHash: 'hash',
    passwordResetTokenHash: 'reset',
    emailVerificationTokenHash: 'verify',
    role: 'user'
  });

  assert.equal(user.email, 'hello@example.com');
  assert.equal(user.password, undefined);
  assert.equal(user.passwordHash, undefined);
  assert.equal(user.passwordResetTokenHash, undefined);
  assert.equal(user.emailVerificationTokenHash, undefined);
});

test('role middleware denies unauthorized roles and allows permitted ones', () => {
  let nextCalled = false;
  const req = { user: { role: 'teacher' } };
  const res = {
    status(code) {
      this.code = code;
      return this;
    },
    json() {}
  };

  const middleware = checkRole(['teacher', 'admin']);
  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);

  const denied = checkRole(['admin']);
  let deniedCalled = false;
  denied({ user: { role: 'teacher' } }, res, () => {
    deniedCalled = true;
  });
  assert.equal(deniedCalled, false);
  assert.equal(res.code, 403);
});

test('admin role is permitted for all protected role checks', () => {
  let nextCalled = false;
  const req = { user: { role: 'admin' } };
  const res = {
    status(code) {
      this.code = code;
      return this;
    },
    json() {}
  };

  const middleware = checkRole(['teacher']);
  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
});

test('sub-admin can access sub-admin protected actions', () => {
  let nextCalled = false;
  const req = { user: { role: 'sub-admin' } };
  const res = {
    status(code) {
      this.code = code;
      return this;
    },
    json() {}
  };

  const middleware = checkRole(['admin', 'sub-admin']);
  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
});
