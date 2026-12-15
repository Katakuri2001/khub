const USER_KEY = 'khub_user';
const AUTH_KEY = 'khub_auth';
const TOKEN_KEY = 'khub_token';

// Access token is held in module memory only, never in localStorage,
// to reduce XSS exfiltration surface. The refresh token remains an
// HttpOnly cookie managed by the Worker.
let accessToken = null;

export function normalizeUser(s) {
  if (!s) return null;
  const t = s.email || s.username || '';
  const rawRole =
    s.role ||
    s.roleName ||
    (Array.isArray(s.roles) && s.roles[0]) ||
    (s.isAdmin ? 'admin' : undefined) ||
    null;
  const role = String(rawRole || '').toLowerCase() === 'sub-admin' ? 'subadmin' : rawRole;
  return {
    id: s.id || t || (typeof t === 'string' ? t.toLowerCase() : null),
    email: t,
    role,
  };
}

export function getProtectedRouteState(user, loading, allowedRoles) {
  if (loading) return 'loading';
  if (!user) return 'unauthenticated';
  if (!allowedRoles?.length) return 'authorized';

  const role = String(user.role || (Array.isArray(user.roles) && user.roles[0]) || '').toLowerCase();
  const isAllowed = allowedRoles.some((allowedRole) => String(allowedRole).toLowerCase() === role);
  return isAllowed ? 'authorized' : 'forbidden';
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
    accessToken = null;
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
    if (token) accessToken = token;
    return true;
  } catch {
    return false;
  }
}

export function getToken() {
  return accessToken;
}

export const getUser = getStoredUser;
export const setUser = setStoredUser;
export const clearAuth = clearAuthStorage;
export const clearUser = clearAuthStorage;
export const setAuth = setAuthStorage;