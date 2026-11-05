import { apiSubscriptions, fetchWithTimeout, authHeaders, normalizeList } from './request';

export async function fetchSubscriptions() {
  const res = await fetchWithTimeout(apiSubscriptions(), {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch subscriptions');
  const data = await res.json();
  return normalizeList(data);
}

export const listSubscriptions = fetchSubscriptions;

export async function createSubscription({ course_id, user_email, payment_plan, screenshot_url }) {
  const res = await fetchWithTimeout(apiSubscriptions(), {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify({ course_id, user_email, payment_plan, screenshot_url }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Subscribe failed' }));
    throw new Error(data.message || 'Subscribe failed');
  }
  const data = await res.json();
  return normalizeList(data);
}

export async function updateSubscription(id, payload) {
  const res = await fetchWithTimeout(`${apiSubscriptions()}/${id}`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Update failed' }));
    throw new Error(data.message || 'Update failed');
  }
  const data = await res.json();
  return normalizeList(data);
}

export async function rejectSubscription(id, reason) {
  const res = await fetchWithTimeout(`${apiSubscriptions()}/${id}/reject`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Could not reject payment' }));
    throw new Error(data.message || 'Could not reject payment');
  }
  return normalizeList(await res.json());
}

export async function payInstallment(id, screenshotUrl) {
  const res = await fetchWithTimeout(`${apiSubscriptions()}/${id}/pay`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify({ screenshotUrl, screenshot_url: screenshotUrl }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Payment failed' }));
    throw new Error(data.message || 'Payment failed');
  }
  return normalizeList(await res.json());
}