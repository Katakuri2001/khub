import { requestJson } from './client';

const API_URL = '/api/teachers';

export async function listTeachers() {
  return requestJson(API_URL);
}

export async function createTeacher(profile) {
  return requestJson(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile)
  });
}

export async function getTeacher(id) {
  return requestJson(`${API_URL}/${id}`);
}

export async function updateTeacher(id, patch) {
  return requestJson(`${API_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch)
  });
}

// Seed demo teachers via demo seed endpoint
export async function seedDemoTeachers() {
  return requestJson('/api/seed', { method: 'POST' });
}
