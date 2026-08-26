const API_BASE = import.meta.env.VITE_API_URL || 'https://khub-api.kaungsethmue2001.workers.dev';

let refreshPromise = null;

function buildUrl(path) {
  if (!path) return API_BASE;
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}

function getHeaders(options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return headers;
}

function getAccessToken() {
  try {
    return sessionStorage.getItem('khub_access_token') || localStorage.getItem('khub_access_token') || '';
  } catch (error) {
    return '';
  }
}

function persistAccessToken(token) {
  try {
    sessionStorage.setItem('khub_access_token', token);
    localStorage.setItem('khub_access_token', token);
  } catch (error) {
    // Ignore storage issues.
  }
}

function clearAuthState() {
  try {
    sessionStorage.removeItem('khub_access_token');
    sessionStorage.removeItem('khub_user');
    sessionStorage.removeItem('khub_auth');
    localStorage.removeItem('khub_access_token');
    localStorage.removeItem('khub_user');
    localStorage.removeItem('khub_auth');
  } catch (error) {
    // Ignore storage issues.
  }
}

async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = fetch(buildUrl('/auth/refresh'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' }
  })
    .then(async (resp) => {
      if (!resp.ok) {
        throw new Error('Unable to refresh session');
      }
      const payload = await resp.json().catch(() => ({}));
      if (payload.accessToken) {
        persistAccessToken(payload.accessToken);
        return payload;
      }
      throw new Error('No access token returned');
    })
    .catch((error) => {
      clearAuthState();
      throw error;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

async function parseJsonResponse(response) {
  const body = await response.text();
  if (!body) return null;
  try {
    return JSON.parse(body);
  } catch (error) {
    return body;
  }
}

export async function requestJson(path, options = {}) {
  const url = buildUrl(path);
  const headers = getHeaders(options);
  const token = getAccessToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const requestOptions = {
    ...options,
    headers,
    credentials: 'include'
  };

  let response = await fetch(url, requestOptions);

  if (
    response.status === 401 &&
    !(options.body instanceof FormData) &&
    !path.includes('/auth/refresh') &&
    !path.includes('/auth/login')
  ) {
    let refreshed = null;
    try {
      refreshed = await refreshAccessToken();
    } catch (error) {
      // Refresh failed; the original 401 response is surfaced below.
    }
    if (refreshed?.accessToken) {
      headers.set('Authorization', `Bearer ${refreshed.accessToken}`);
      response = await fetch(url, { ...requestOptions, headers });
    }
  }

  if (!response.ok) {
    const payload = await parseJsonResponse(response);
    throw new Error(payload?.message || 'Request failed');
  }

  return parseJsonResponse(response);
}

export function getApiBase() {
  return API_BASE;
}
