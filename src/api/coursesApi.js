import { apiCourses, fetchWithTimeout, authHeaders, getApiOrigin } from './request';

export async function fetchCourses() {
  const res = await fetchWithTimeout(apiCourses(), {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch courses' }));
    throw new Error(data.message || 'Failed to fetch courses');
  }
  return res.json();
}

export const listCourses = fetchCourses;

export async function fetchCourse(id) {
  const res = await fetchWithTimeout(`${apiCourses()}/${id}`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch course' }));
    throw new Error(data.message || 'Failed to fetch course');
  }
  return res.json();
}

export const getCourse = fetchCourse;

export async function createCourse(payload) {
  const res = await fetchWithTimeout(apiCourses(), {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create course' }));
    throw new Error(data.message || 'Failed to create course');
  }
  return res.json();
}

export async function updateCourse(id, payload) {
  const res = await fetchWithTimeout(`${apiCourses()}/${id}`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to update course' }));
    throw new Error(data.message || 'Failed to update course');
  }
  return res.json();
}

export async function deleteCourse(id) {
  const res = await fetchWithTimeout(`${apiCourses()}/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to delete course' }));
    throw new Error(data.message || 'Failed to delete course');
  }
  return res.json();
}

export async function fetchCourseVideos(id) {
  const res = await fetchWithTimeout(`${apiCourses()}/${id}/videos`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch videos' }));
    throw new Error(data.message || 'Failed to fetch videos');
  }
  const data = await res.json();
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.lessons)) return data.lessons;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

export async function seedDemoCourses() {
  const targets = [`${apiCourses()}/seed-demo`, `${getApiOrigin()}/seed`];
  let res;
  try {
    res = await fetchWithTimeout(targets[0], {
      method: 'POST',
      headers: authHeaders(true),
      credentials: 'include',
    });
  } catch (e) {
    try {
      res = await fetchWithTimeout(targets[1], {
        method: 'POST',
        headers: authHeaders(true),
        credentials: 'include',
      });
    } catch {
      throw new Error('Failed to seed demo courses: ' + e.message);
    }
  }
  if (!res || !res.ok) {
    try {
      res = await fetchWithTimeout(targets[1], {
        method: 'POST',
        headers: authHeaders(true),
        credentials: 'include',
      });
    } catch (e) {
      const body = await (res && res.text ? res.text().catch(() => '') : Promise.resolve(''));
      throw new Error('Failed to seed demo courses: ' + (body || e.message || 'unknown'));
    }
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error('Failed to seed demo courses: ' + body);
  }
  return res.json();
}