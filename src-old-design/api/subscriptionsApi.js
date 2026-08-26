import { requestJson } from './client';

const API_URL = '/api/subscriptions';

export async function listSubscriptions() {
  return requestJson(API_URL);
}

export async function getSubscription(id) {
  return requestJson(`${API_URL}/${id}`);
}

export async function subscribe(courseId, userEmail, paymentPlan = 'full') {
  return requestJson(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ courseId, userEmail, paymentPlan })
  });
}

export async function makePayment(subscriptionId) {
  return requestJson(`${API_URL}/${subscriptionId}/pay`, { method: 'POST' });
}

export async function seedDemoSubscriptions() {
  return requestJson('/api/seed', { method: 'POST' });
}
