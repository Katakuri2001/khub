import { getApiBase } from '../config';
import { fetchWithTimeout, authHeaders, normalizeList } from './request';

const newsEndpoint = () => `${getApiBase()}/news`;

export async function fetchNews() {
  const res = await fetchWithTimeout(newsEndpoint(), {
    method: 'GET',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch news');
  const data = await res.json().catch(() => null);
  const list = normalizeList(data);
  return Array.isArray(list) ? list : list && Array.isArray(list.results) ? list.results : [];
}

export async function createNews(payload) {
  const res = await fetchWithTimeout(newsEndpoint(), {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Failed' }));
    throw new Error(err.message || 'Failed to create news');
  }
  return res.json();
}

export async function deleteNews(id) {
  const res = await fetchWithTimeout(`${newsEndpoint()}/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Failed' }));
    throw new Error(err.message || 'Failed to delete news');
  }
  return res.json();
}