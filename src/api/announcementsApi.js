import { getApiBase, fetchWithTimeout, authHeaders } from './request';

export async function fetchCourseAnnouncements(courseId) {
  const res = await fetchWithTimeout(`${getApiBase()}/courses/${courseId}/announcements`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch announcements' }));
    throw new Error(data.message || 'Failed to fetch announcements');
  }
  return res.json();
}

export async function createCourseAnnouncement(payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/courses/${payload.courseId}/announcements`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create announcement' }));
    throw new Error(data.message || 'Failed to create announcement');
  }
  return res.json();
}

export async function updateCourseAnnouncement(courseId, announcementId, payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/courses/${courseId}/announcements/${announcementId}`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to update announcement' }));
    throw new Error(data.message || 'Failed to update announcement');
  }
  return res.json();
}

export async function deleteCourseAnnouncement(courseId, announcementId) {
  const res = await fetchWithTimeout(`${getApiBase()}/courses/${courseId}/announcements/${announcementId}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to delete announcement' }));
    throw new Error(data.message || 'Failed to delete announcement');
  }
  return res.json();
}
