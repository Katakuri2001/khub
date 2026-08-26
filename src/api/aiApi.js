import { apiFetch } from './request.js';

export async function askFAQ(question, sectionContext) {
  const data = await apiFetch('/api/ai/faq', {
    method: 'POST',
    json: true,
    body: JSON.stringify({ question, sectionContext })
  });
  return data.answer;
}