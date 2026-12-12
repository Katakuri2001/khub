import { getApiBase, fetchWithTimeout, authHeaders, normalizeList } from './request';

export async function fetchMyProgress(courseId = null) {
  const url = courseId ? `${getApiBase()}/progress?courseId=${encodeURIComponent(courseId)}` : `${getApiBase()}/progress`;
  const res = await fetchWithTimeout(url, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? normalizeList(data) : [];
}

export async function markLessonComplete(lessonId) {
  const res = await fetchWithTimeout(`${getApiBase()}/progress`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify({ lessonId }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to save progress' }));
    throw new Error(data.message || 'Failed to save progress');
  }
  return res.json();
}

export async function updateProgressPosition(lessonId, positionSeconds, durationSeconds = 0) {
  const res = await fetchWithTimeout(`${getApiBase()}/progress`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify({ lessonId, positionSeconds, durationSeconds }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to save progress' }));
    throw new Error(data.message || 'Failed to save progress');
  }
  return res.json();
}
