import { getApiBase, fetchWithTimeout, authHeaders } from './request';

export async function fetchTeacherAnalytics() {
  const res = await fetchWithTimeout(`${getApiBase()}/teacher/analytics`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch analytics' }));
    throw new Error(data.message || 'Failed to fetch analytics');
  }
  return res.json();
}

export async function fetchCourseAnalytics(courseId) {
  const res = await fetchWithTimeout(`${getApiBase()}/teacher/courses/${courseId}/analytics`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch course analytics' }));
    throw new Error(data.message || 'Failed to fetch course analytics');
  }
  return res.json();
}
