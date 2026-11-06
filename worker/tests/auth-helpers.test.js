import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createJwtToken,
  verifyJwtToken,
  hashPassword,
  comparePassword,
  normalizeRole,
  parseExpiresIn,
} from '../src/auth.js';

test('auth helpers are exported and callable', () => {
  assert.equal(typeof createJwtToken, 'function');
  assert.equal(typeof verifyJwtToken, 'function');
  assert.equal(typeof hashPassword, 'function');
  assert.equal(typeof comparePassword, 'function');
  assert.equal(typeof normalizeRole, 'function');
  assert.equal(typeof parseExpiresIn, 'function');
});

test('normalizeRole maps sub-admin to subadmin', () => {
  assert.equal(normalizeRole('sub-admin'), 'subadmin');
  assert.equal(normalizeRole('admin'), 'admin');
  assert.equal(normalizeRole('user'), 'user');
});

test('parseExpiresIn parses duration strings', () => {
  assert.equal(parseExpiresIn('15m'), 15 * 60 * 1000);
  assert.equal(parseExpiresIn('7d'), 7 * 24 * 60 * 60 * 1000);
  assert.equal(parseExpiresIn('30s'), 30 * 1000);
});
