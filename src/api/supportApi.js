import { getApiBase } from './request';

export async function submitSupport(payload) {
  const res = await fetch(`${getApiBase()}/support`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to submit support request' }));
    throw new Error(data.message || 'Failed to submit support request');
  }
  return res.json();
}