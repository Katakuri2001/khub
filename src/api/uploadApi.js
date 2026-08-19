import { requestJson } from './client';

const API_URL = '/api/uploads';

export async function uploadFile(file) {
  if (!file) return null;

  const formData = new FormData();
  formData.append('file', file);

  return requestJson(API_URL, {
    method: 'POST',
    body: formData
  });
}

export async function listUploads() {
  return requestJson(API_URL);
}

export async function deleteUpload(id) {
  return requestJson(`${API_URL}/${id}`, { method: 'DELETE' });
}

// Attempt to clear uploads. If server exposes a clear endpoint, call it; otherwise no-op.
export async function clearUploads() {
  try {
    return requestJson('/api/uploads/clear', { method: 'POST' });
  } catch (err) {
    // fallback: return null — not critical for production
    return null;
  }
}
