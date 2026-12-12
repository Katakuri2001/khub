import { getApiBase, fetchWithTimeout, authHeaders } from './request';

export async function fetchQuizzes() {
  const res = await fetchWithTimeout(`${getApiBase()}/quizzes`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch quizzes' }));
    throw new Error(data.message || 'Failed to fetch quizzes');
  }
  return res.json();
}

export async function createQuiz(payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/quizzes`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create quiz' }));
    throw new Error(data.message || 'Failed to create quiz');
  }
  return res.json();
}

export async function updateQuiz(id, payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/quizzes/${id}`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to update quiz' }));
    throw new Error(data.message || 'Failed to update quiz');
  }
  return res.json();
}

export async function deleteQuiz(id) {
  const res = await fetchWithTimeout(`${getApiBase()}/quizzes/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to delete quiz' }));
    throw new Error(data.message || 'Failed to delete quiz');
  }
  return res.json();
}

export async function fetchQuizQuestions(quizId) {
  const res = await fetchWithTimeout(`${getApiBase()}/quizzes/${quizId}/questions`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch quiz questions' }));
    throw new Error(data.message || 'Failed to fetch quiz questions');
  }
  return res.json();
}

export async function submitQuizAttempt(quizId, payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/quizzes/${quizId}/attempt`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to submit quiz attempt' }));
    throw new Error(data.message || 'Failed to submit quiz attempt');
  }
  return res.json();
}

export async function fetchQuizAttempts(quizId) {
  const res = await fetchWithTimeout(`${getApiBase()}/quizzes/${quizId}/attempts`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to fetch quiz attempts' }));
    throw new Error(data.message || 'Failed to fetch quiz attempts');
  }
  return res.json();
}
