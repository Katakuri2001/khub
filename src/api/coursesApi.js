import { requestJson } from './client';

const API_URL = '/api/courses';

export async function listCourses() {
  return requestJson(API_URL);
}

export async function getCourse(id) {
  return requestJson(`${API_URL}/${id}`);
}

export async function createCourse(course) {
  return requestJson(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(course)
  });
}

export async function updateCourse(id, patch) {
  return requestJson(`${API_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch)
  });
}

export async function deleteCourse(id) {
  return requestJson(`${API_URL}/${id}`, { method: 'DELETE' });
}

// Seed demo courses (calls the server demo seed endpoint when available)
export async function seedDemoCourses() {
  return requestJson('/api/seed', { method: 'POST' });
}
