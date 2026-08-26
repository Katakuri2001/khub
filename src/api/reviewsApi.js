import { getApiBase, fetchWithTimeout, authHeaders, normalizeList } from './request';

export async function fetchReviews(courseId = null) {
  const url = courseId 
    ? `${getApiBase()}/reviews?course_id=${courseId}`
    : `${getApiBase()}/reviews`;
  
  const res = await fetchWithTimeout(url, {
    headers: authHeaders(),
    credentials: 'include',
  });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch reviews' }));
    throw new Error(data.message || 'Failed to fetch reviews');
  }
  
  return normalizeList(await res.json());
}

export async function createReview(payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/reviews`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create review' }));
    throw new Error(data.message || 'Failed to create review');
  }
  
  return res.json();
}

export async function updateReview(id, payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/reviews/${id}`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to update review' }));
    throw new Error(data.message || 'Failed to update review');
  }
  
  return res.json();
}

export async function deleteReview(id) {
  const res = await fetchWithTimeout(`${getApiBase()}/reviews/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to delete review' }));
    throw new Error(data.message || 'Failed to delete review');
  }
  
  return res.json();
}

export async function fetchCourseRatings(courseId) {
  const res = await fetchWithTimeout(`${getApiBase()}/courses/${courseId}/ratings`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch course ratings' }));
    throw new Error(data.message || 'Failed to fetch course ratings');
  }
  
  return res.json();
}

export async function fetchPopularCourses() {
  const res = await fetchWithTimeout(`${getApiBase()}/courses/popular`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch popular courses' }));
    throw new Error(data.message || 'Failed to fetch popular courses');
  }
  
  return normalizeList(await res.json());
}