import { apiUploads, fetchWithTimeout, normalizeList, authHeaders } from './request';

export async function fetchUploads() {
  const res = await fetchWithTimeout(apiUploads(), {
    method: 'GET',
    headers: authHeaders(true),
    credentials: 'include',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Failed to load uploads' }));
    throw new Error(err.message || 'Failed to load uploads');
  }
  return normalizeList(await res.json());
}

export async function deleteUpload(filename) {
  const res = await fetchWithTimeout(`${apiUploads()}/${encodeURIComponent(filename)}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Failed to delete upload' }));
    throw new Error(err.message || 'Failed to delete upload');
  }
  return normalizeList(await res.json());
}

export async function clearUploads() {
  const res = await fetchWithTimeout(`${apiUploads()}/clear`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error('Failed to clear uploads: ' + body);
  }
  return normalizeList(await res.json());
}