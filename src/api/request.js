import { getApiBase, getAuthBase, getApiOrigin, IS_WORKER_HOST } from '../config';
import { getToken, getStoredUser, setAuthStorage } from '../utils/auth';

const snakeToCamel = (s) => s.replace(/_([a-z])/g, (_m, c) => c.toUpperCase());

function deepCamel(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(deepCamel);
  const out = {};
  Object.keys(obj).forEach((key) => {
    out[snakeToCamel(key)] = deepCamel(obj[key]);
  });
  return out;
}

function normalizeList(s) {
  if (!s) return undefined;
  if (Array.isArray(s)) return s.map(deepCamel);
  if (s.results && Array.isArray(s.results)) return s.results.map(deepCamel);
  return deepCamel(s);
}

export function authHeaders(json = true) {
  const token = getToken();
  const auth = token ? { Authorization: `Bearer ${token}` } : {};
  return json ? { ...auth, 'Content-Type': 'application/json' } : auth;
}

export const jsonHeaders = authHeaders;

let refreshInFlight = null;

export async function refreshAccessToken() {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${getAuthBase()}/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.accessToken) {
        setAuthStorage(data.accessToken, data.user || getStoredUser());
        return data.accessToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      setTimeout(() => {
        refreshInFlight = null;
      }, 100);
    }
  })();
  return refreshInFlight;
}

const AUTH_URL_PATTERN = /\/auth\/(login|signin|signup|register|refresh|logout|validate|password-reset|email-verification)/;

async function rawFetch(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout || 15000);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

export async function fetchWithTimeout(url, options = {}, timeout = 15000) {
  const headers = Object.assign({}, options.headers || {});
  if (!headers.Authorization) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const isAuthUrl = AUTH_URL_PATTERN.test(url);
  let res = await rawFetch(url, { ...options, headers, timeout });
  if (res.status === 401 && !isAuthUrl && !options._retried) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      headers.Authorization = `Bearer ${newToken}`;
      res = await rawFetch(url, { ...options, headers, timeout, _retried: true });
    }
  }
  return res;
}

export const apiCourses = () => `${getApiBase()}/courses`;
export const apiUploads = () => `${getApiBase()}/uploads`;
export const apiSubscriptions = () => `${getApiBase()}/subscriptions`;
export const apiSettings = () => `${getApiBase()}/settings`;

export const getR2Url = (key) =>
  key ? `${getApiOrigin()}/r2/${encodeURIComponent(String(key))}` : null;

/**
 * Resolve any media URL stored in the database to an absolute URL:
 * - absolute http(s), data:, blob: pass through
 * - legacy "/r2/<key>" relative paths resolve against the API origin
 */
export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/r2/')) {
    try {
      return getR2Url(decodeURIComponent(trimmed.slice(4)));
    } catch {
      return `${getApiOrigin()}${trimmed}`;
    }
  }
  if (trimmed.startsWith('/')) return trimmed; // same-origin static asset
  return getR2Url(trimmed); // bare R2 key
}

export async function uploadFile(file) {
  if (!file) return null;
  if (IS_WORKER_HOST) {
    const o = `${Date.now()}-${file.name}`.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    const url = `${apiUploads()}?key=${encodeURIComponent(o)}&original=${encodeURIComponent(file.name)}`;
    const body = await file.arrayBuffer();
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream', ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) },
      credentials: 'include',
      body,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: 'Upload failed' }));
      throw new Error(err.message || 'Upload failed');
    }
    return normalizeList(await res.json());
  }
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(apiUploads(), {
    method: 'POST',
    headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    credentials: 'include',
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Upload failed' }));
    throw new Error(err.message || 'Upload failed');
  }
  return normalizeList(await res.json());
}

export { deepCamel as camelizeResponse, normalizeList, snakeToCamel, getAuthBase, getApiOrigin, getApiBase };
