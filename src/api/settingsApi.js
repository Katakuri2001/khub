import { apiSettings, fetchWithTimeout, authHeaders } from './request';

export async function getSetting(key) {
  const res = await fetchWithTimeout(`${apiSettings()}/${key}`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data.value) return null;
  try {
    return JSON.parse(data.value);
  } catch {
    return data.value;
  }
}

export async function setSetting(key, value) {
  const res = await fetchWithTimeout(`${apiSettings()}/${key}`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify({ value: typeof value === 'string' ? value : JSON.stringify(value) }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Update failed' }));
    throw new Error(data.message || 'Update failed');
  }
  return res.json();
}

export async function getPaymentQr() {
  const res = await fetchWithTimeout(`${apiSettings()}/payment_qr`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.url ?? null;
}

export async function setPaymentQr(url) {
  const res = await fetchWithTimeout(`${apiSettings()}/payment_qr`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify({ url }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Update failed' }));
    throw new Error(data.message || 'Update failed');
  }
  const data = await res.json();
  return data.url;
}