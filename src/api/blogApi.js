import { getApiOrigin, fetchWithTimeout, authHeaders } from './request';

export async function fetchPosts() {
  const res = await fetchWithTimeout(`${getApiOrigin()}/blog`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch posts' }));
    throw new Error(data.message || 'Failed to fetch posts');
  }
  return res.json();
}

export async function fetchPost(id) {
  const res = await fetchWithTimeout(`${getApiOrigin()}/blog/${encodeURIComponent(id)}`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch article' }));
    throw new Error(data.message || 'Failed to fetch article');
  }
  return res.json();
}

export const listPosts = fetchPosts;