import { getAuthBase, getApiOrigin, fetchWithTimeout } from './request';
import { getToken, setAuthStorage, clearAuthStorage, setStoredUser } from '../utils/auth';

const BASE = getAuthBase();

export async function signin(email, password) {
  const candidates = [`${BASE}/login`, `${BASE}/signin`];
  let res = null;
  for (const url of candidates) {
    try {
      res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      if (res.ok || res.status === 401 || res.status === 400 || res.status === 429) break;
    } catch {
      /* try next candidate */
    }
  }
  if (!res)
    throw new Error('Network error: could not reach authentication server');
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Sign in failed' }));
    throw new Error(data.message || 'Sign in failed');
  }
  const data = await res.json();
  return { ...data, token: data.accessToken || data.token };
}

export async function signup(username, email, password) {
  const res = await fetchWithTimeout(`${BASE}/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ username, email, password }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Sign up failed' }));
    throw new Error(data.message || 'Sign up failed');
  }
  const data = await res.json();
  return { ...data, token: data.accessToken || data.token };
}

export async function requestPasswordReset(email) {
  const res = await fetchWithTimeout(`${BASE}/password-reset/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Could not request a password reset' }));
    throw new Error(data.message || 'Could not request a password reset');
  }
  return res.json();
}

export async function confirmPasswordReset(token, password) {
  const res = await fetchWithTimeout(`${BASE}/password-reset/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ token, password }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Could not reset the password' }));
    throw new Error(data.message || 'Could not reset the password');
  }
  return res.json();
}

export async function validateSession(token) {
  const getReq = token
    ? { method: 'GET', headers: { Authorization: `Bearer ${token}` } }
    : { method: 'GET', credentials: 'include' };
  const postReq = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    credentials: 'include',
    body: JSON.stringify(token ? { token } : {}),
  };
  const candidates = [
    [`${BASE}/validate`, getReq],
    [`${getApiOrigin()}/api/auth/validate`, getReq],
    [`${BASE}/validate`, postReq],
  ];
  for (const [url, options] of candidates) {
    try {
      const res = await fetchWithTimeout(url, options);
      if (!res.ok) continue;
      return res.json();
    } catch {
      /* try next */
    }
  }
  return { valid: false };
}

export async function apiLogout() {
  try {
    await fetchWithTimeout(`${getAuthBase()}/logout`, { method: 'POST', credentials: 'include' });
  } catch {
    /* best effort */
  }
}

export function persistAuth(token, user) {
  setAuthStorage(token, user);
  setStoredUser(user);
}

export function persistUser(user) {
  setStoredUser(user);
}

export function wipeAuth() {
  clearAuthStorage();
}

export async function changePassword(currentPassword, newPassword) {
  const token = getToken();
  const res = await fetchWithTimeout(`${BASE}/change-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    credentials: 'include',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to change password' }));
    throw new Error(data.message || 'Failed to change password');
  }
  return res.json();
}

export { getToken };