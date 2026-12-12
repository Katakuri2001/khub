import { getApiBase, fetchWithTimeout, authHeaders } from './request';

export async function fetchTeachingCalendar(teacherId) {
  const res = await fetchWithTimeout(`${getApiBase()}/teacher/calendar`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch calendar' }));
    throw new Error(data.message || 'Failed to fetch calendar');
  }
  return res.json();
}

export async function createTeachingEvent(payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/teacher/calendar`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create event' }));
    throw new Error(data.message || 'Failed to create event');
  }
  return res.json();
}

export async function updateTeachingEvent(eventId, payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/teacher/calendar/${eventId}`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to update event' }));
    throw new Error(data.message || 'Failed to update event');
  }
  return res.json();
}

export async function deleteTeachingEvent(eventId) {
  const res = await fetchWithTimeout(`${getApiBase()}/teacher/calendar/${eventId}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to delete event' }));
    throw new Error(data.message || 'Failed to delete event');
  }
  return res.json();
}
