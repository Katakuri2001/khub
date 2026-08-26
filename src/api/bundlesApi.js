import { getApiBase, fetchWithTimeout, authHeaders } from './request';

const apiBundles = () => `${getApiBase()}/bundles`;

export async function fetchBundles() {
  const res = await fetchWithTimeout(apiBundles(), {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch bundles');
  return res.json();
}

export async function createBundle(payload) {
  const res = await fetchWithTimeout(apiBundles(), {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create bundle' }));
    throw new Error(data.message || 'Failed to create bundle');
  }
  return res.json();
}