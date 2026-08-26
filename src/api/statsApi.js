import { getApiOrigin, fetchWithTimeout, normalizeList } from './request';

export async function fetchStats() {
  try {
    const res = await fetchWithTimeout(`${getApiOrigin()}/api/stats`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    return normalizeList(await res.json());
  } catch {
    return null;
  }
}
