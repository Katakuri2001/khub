import { getApiBase, fetchWithTimeout, authHeaders } from './request';

export async function fetchAssignments() {
  const res = await fetchWithTimeout(`${getApiBase()}/assignments`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch assignments' }));
    throw new Error(data.message || 'Failed to fetch assignments');
  }
  return res.json();
}

export async function createAssignment(payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/assignments`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create assignment' }));
    throw new Error(data.message || 'Failed to create assignment');
  }
  return res.json();
}

export async function updateAssignment(id, payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/assignments/${id}`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to update assignment' }));
    throw new Error(data.message || 'Failed to update assignment');
  }
  return res.json();
}

export async function deleteAssignment(id) {
  const res = await fetchWithTimeout(`${getApiBase()}/assignments/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to delete assignment' }));
    throw new Error(data.message || 'Failed to delete assignment');
  }
  return res.json();
}

export async function fetchAssignmentSubmissions(assignmentId) {
  const res = await fetchWithTimeout(`${getApiBase()}/assignments/${assignmentId}/submissions`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch submissions' }));
    throw new Error(data.message || 'Failed to fetch submissions');
  }
  return res.json();
}

export async function submitAssignment(assignmentId, payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/assignments/${assignmentId}/submit`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to submit assignment' }));
    throw new Error(data.message || 'Failed to submit assignment');
  }
  return res.json();
}

export async function gradeSubmission(submissionId, payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/submissions/${submissionId}/grade`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to grade submission' }));
    throw new Error(data.message || 'Failed to grade submission');
  }
  return res.json();
}
