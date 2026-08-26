import { apiFetch } from './request.js';

export async function uploadFile(file) {
  if (!file) return null;

  const formData = new FormData();
  formData.append('file', file);

  return apiFetch('/api/uploads', {
    method: 'POST',
    body: formData
  });
}

export async function listUploads() {
  return apiFetch('/api/uploads');
}

export async function deleteUpload(id) {
  return apiFetch(`/api/uploads/${id}`, { method: 'DELETE' });
}

export async function clearUploads() {
  try {
    return await apiFetch('/api/uploads', { method: 'DELETE' });
  } catch (err) {
    return null;
  }
}