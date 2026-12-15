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
import * as auth from './auth.js';

function getProtectedRouteState(...args) {
  assert.equal(typeof auth.getProtectedRouteState, 'function');
  return auth.getProtectedRouteState(...args);
}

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

test('protected route stays loading without a cached user during restoration', () => {
  assert.equal(getProtectedRouteState(null, true, ['admin']), 'loading');
});

test('protected route hides a cached admin while restoration is pending', () => {
  assert.equal(getProtectedRouteState({ role: 'admin' }, true, ['admin']), 'loading');
});

test('protected route rejects a missing user after restoration', () => {
  assert.equal(getProtectedRouteState(null, false, ['admin']), 'unauthenticated');
});

test('protected route rejects a user with a disallowed role', () => {
  assert.equal(getProtectedRouteState({ role: 'user' }, false, ['admin']), 'forbidden');
});

test('protected route accepts an allowed role case-insensitively', () => {
  assert.equal(getProtectedRouteState({ role: 'Teacher' }, false, ['teacher']), 'authorized');
});

test('stored sub-admin role is normalized for admin-role routes', () => {
  clearAuthStorage();
  setAuthStorage('token', { id: 'u1', email: 'a@b.c', role: 'sub-admin' });
  assert.equal(getStoredUser().role, 'subadmin');
  assert.equal(getProtectedRouteState(getStoredUser(), false, ['admin', 'subadmin']), 'authorized');
  clearAuthStorage();
});

test('protected route accepts any authenticated user without role restrictions', () => {
  assert.equal(getProtectedRouteState({ role: 'teacher' }, false, null), 'authorized');
});
