import { getApiBase, fetchWithTimeout, authHeaders } from './request';

const apiCategories = () => `${getApiBase()}/categories`;

export async function fetchCategories() {
  const res = await fetchWithTimeout(apiCategories(), {
    method: 'GET',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch categories' }));
    throw new Error(data.message || 'Failed to fetch categories');
  }
  return res.json();
}

export const listCategories = fetchCategories;

export async function createCategory(name, icon = null) {
  const res = await fetchWithTimeout(apiCategories(), {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify({ name, icon }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create category' }));
    throw new Error(data.message || 'Failed to create category');
  }
  return res.json();
}