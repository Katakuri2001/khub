import test from 'node:test';
import assert from 'node:assert/strict';

// Mock localStorage for Node.js test environment
globalThis.localStorage = {
  _store: {},
  getItem(k) { return this._store[k] ?? null; },
  setItem(k, v) { this._store[k] = String(v); },
  removeItem(k) { delete this._store[k]; },
  clear() { this._store = {}; },
};

import {
  getToken,
  setAuthStorage,
  clearAuthStorage,
  getStoredUser,
} from './auth.js';

test('access token is held in memory, not localStorage', () => {
  clearAuthStorage();
  setAuthStorage('access-token-123', { id: 'u1', email: 'a@b.c', role: 'user' });
  assert.equal(getToken(), 'access-token-123');
  assert.equal(localStorage.getItem('khub_token'), null);
  clearAuthStorage();
  assert.equal(getToken(), null);
});

test('getStoredUser still reads user from localStorage', () => {
  clearAuthStorage();
  localStorage.setItem('khub_user', JSON.stringify({ id: 'u1', email: 'a@b.c', role: 'user' }));
  const user = getStoredUser();
  assert.equal(user.email, 'a@b.c');
  assert.equal(user.role, 'user');
  clearAuthStorage();
});
