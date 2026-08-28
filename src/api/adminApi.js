import { getApiOrigin, getAuthBase, authHeaders } from './request';

async function adminFetch(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: { ...authHeaders(options.body ? true : false), ...(options.headers || {}) },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(data.message || 'Request failed');
  }
  return res.json();
}

export async function fetchAdminUsers() {
  return adminFetch(`${getApiOrigin()}/admin/users`);
}

export async function deleteAdminUser(id) {
  return adminFetch(`${getApiOrigin()}/admin/users/${id}`, { method: 'DELETE' });
}

export async function deleteAdminTeacher(id) {
  return adminFetch(`${getApiOrigin()}/admin/teachers/${id}`, { method: 'DELETE' });
}

export async function createSubAdmin(payload) {
  return adminFetch(`${getAuthBase()}/create-subadmin`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createAdmin(payload) {
  return adminFetch(`${getAuthBase()}/create-admin`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}