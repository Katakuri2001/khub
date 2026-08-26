import { getApiBase, fetchWithTimeout, authHeaders, normalizeList } from './request.js';

export async function listTeachers() {
  const res = await fetchWithTimeout(`${getApiBase()}/teachers`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch teachers');
  return normalizeList(await res.json());
}

export async function createTeacher(profile) {
  const res = await fetchWithTimeout(`${getApiBase()}/teachers`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(profile),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create teacher' }));
    throw new Error(data.message || 'Failed to create teacher');
  }
  return res.json();
}

export async function updateTeacher(id, patch) {
  const res = await fetchWithTimeout(`${getApiBase()}/teachers/${id}`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to update teacher' }));
    throw new Error(data.message || 'Failed to update teacher');
  }
  return res.json();
}

export async function deleteTeacher(id) {
  const res = await fetchWithTimeout(`${getApiBase()}/teachers/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to delete teacher');
  return res.json();
}

export async function seedDemoTeachers() {
  const res = await fetchWithTimeout(`${getApiBase()}/teachers/seed-demo`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to seed demo teachers');
  return res.json();
}