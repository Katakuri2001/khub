import { requestJson } from './client';

const API_URL = '/api/notifications';

export async function listNotifications() {
  return requestJson(API_URL);
}

export async function createNotification(note) {
  return requestJson(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(note)
  });
}

export async function markRead(id) {
  return requestJson(`${API_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ handled: true })
  });
}

export async function updateNotification(id, patch) {
  return requestJson(`${API_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch)
  });
}

// Seed demo notifications via the demo seed endpoint
export async function seedDemoNotifications() {
  return requestJson('/api/seed', { method: 'POST' });
}
