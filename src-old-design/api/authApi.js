import { clearSession, setAccessToken, setSession } from '../utils/auth';
import { requestJson } from './client';

export async function signIn(email, password) {
  const payload = await requestJson('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  if (payload?.accessToken) {
    setAccessToken(payload.accessToken);
    setSession(payload.user, payload.accessToken);
  }

  return payload;
}

export async function registerUser(payload) {
  const response = await requestJson('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (response?.accessToken) {
    setAccessToken(response.accessToken);
    setSession(response.user, response.accessToken);
  }

  return response;
}

export async function getCurrentUser() {
  try {
    const payload = await requestJson('/auth/validate');
    return payload?.user || null;
  } catch (error) {
    return null;
  }
}

export async function validateToken() {
  try {
    const payload = await requestJson('/auth/validate');
    return payload;
  } catch (error) {
    return { valid: false };
  }
}

export async function logout() {
  try {
    await requestJson('/auth/logout', {
      method: 'POST'
    });
  } catch (error) {
    // Ignore logout errors and clear the client session anyway.
  }
  clearSession();
}

export async function requestPasswordReset(email) {
  return requestJson('/auth/password-reset/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  });
}

export async function confirmPasswordReset(token, password) {
  return requestJson('/auth/password-reset/confirm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password })
  });
}

export async function resendVerificationEmail(email) {
  return requestJson('/auth/email-verification/resend', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  });
}

export async function confirmEmailVerification(token) {
  return requestJson('/auth/email-verification/confirm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token })
  });
}
