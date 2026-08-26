import { getApiBase, fetchWithTimeout, authHeaders } from './request';

export async function listNotifications() {
  const res = await fetchWithTimeout(`${getApiBase()}/notifications`, {
    method: 'GET',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to load notifications' }));
    throw new Error(data.message || 'Failed to load notifications');
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function createNotification(note) {
  const res = await fetchWithTimeout(`${getApiBase()}/notifications`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(note)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create notification' }));
    throw new Error(data.message || 'Failed to create notification');
  }
  return res.json();
}

export async function markRead(id) {
  return updateNotification(id, { handled: true });
}

export async function updateNotification(id, patch) {
  const res = await fetchWithTimeout(`${getApiBase()}/notifications/${id}`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(patch)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to update notification' }));
    throw new Error(data.message || 'Failed to update notification');
  }
  return res.json();
}

export async function seedDemoNotifications() {
  const res = await fetchWithTimeout(`${getApiBase()}/notifications/seed-demo`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to seed notifications' }));
    throw new Error(data.message || 'Failed to seed notifications');
  }
  return res.json();
}