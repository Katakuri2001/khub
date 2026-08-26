const USER_KEY = 'khub_user';
const AUTH_KEY = 'khub_auth';
const TOKEN_KEY = 'khub_token';

export function normalizeUser(s) {
  if (!s) return null;
  const t = s.email || s.username || '';
  const r =
    s.role ||
    s.roleName ||
    (Array.isArray(s.roles) && s.roles[0]) ||
    (s.isAdmin ? 'admin' : undefined) ||
    null;
  return {
    id: s.id || t || (typeof t === 'string' ? t.toLowerCase() : null),
    email: t,
    role: r,
  };
}

export function getStoredUser() {
  try {
    const s = localStorage.getItem(USER_KEY);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(s) {
  try {
    const t = normalizeUser(s) || null;
    localStorage.setItem(USER_KEY, JSON.stringify(t));
    return true;
  } catch {
    return false;
  }
}

export function clearAuthStorage() {
  try {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(AUTH_KEY);
    localStorage.removeItem(TOKEN_KEY);
    return true;
  } catch {
    return false;
  }
}

export function setAuthStorage(token, user) {
  try {
    if (user) {
      const r = normalizeUser(user) || null;
      localStorage.setItem(USER_KEY, JSON.stringify(r));
      localStorage.setItem(AUTH_KEY, JSON.stringify({ user: r }));
    }
    if (token) localStorage.setItem(TOKEN_KEY, token);
    return true;
  } catch {
    return false;
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export const getUser = getStoredUser;
export const setUser = setStoredUser;
export const clearAuth = clearAuthStorage;
export const setAuth = setAuthStorage;