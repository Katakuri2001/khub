const API_CONFIG = {
  development: { API_URL: 'https://khub-api.kaungsethmue2001.workers.dev' },
  production: { API_URL: 'https://khub-api.kaungsethmue2001.workers.dev' },
};

const MODE = import.meta.env?.MODE || 'development';

const resolved = API_CONFIG[MODE] || API_CONFIG.development;

const stripBase = (s) =>
  String(s || '')
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');

const resolveBase = () => {
  const fromEnv = import.meta.env?.VITE_API_URL;
  const base = fromEnv || resolved.API_URL;
  return stripBase(base);
};

const API_BASE = resolveBase();

export function getApiOrigin() {
  return API_BASE;
}

export function getApiBase() {
  return `${API_BASE}/api`;
}

export function getAuthBase() {
  return `${API_BASE}/auth`;
}

export const IS_WORKER_HOST = (() => {
  try {
    const t = new URL(API_BASE);
    return (
      t.hostname.includes('workers.dev') ||
      t.hostname.includes('cloudflare') ||
      t.hostname.includes('workers')
    );
  } catch {
    return false;
  }
})();

export default API_BASE;