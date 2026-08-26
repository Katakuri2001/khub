import React, { useState } from 'react';
import { askFAQ } from '../../api/aiApi';

export default function FAQ({ context }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const common = [
    'How do I enroll in a course?',
    'What payment methods are accepted?',
    'How do I contact a teacher?'
  ];

  async function handleAsk(q) {
    const qtext = q || question;
    if (!qtext) return;
    setLoading(true); setError(null); setAnswer(null);
    try {
      const ans = await askFAQ(qtext, context);
      setAnswer(ans);
    } catch (e) {
      setError(e.message || 'Failed to fetch answer');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="faq-section">
      <h3>FAQ</h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask a question about this section" style={{flex:1}} />
        <button onClick={()=>handleAsk()} disabled={loading}>Ask AI</button>
      </div>

      <div style={{ marginBottom: 8 }}>
        {common.map((c)=> (
          <button key={c} onClick={()=>handleAsk(c)} style={{ marginRight: 8, marginBottom: 8 }}>{c}</button>
        ))}
      </div>

      <div className="faq-answer" style={{ minHeight: 60, border: '1px solid #eee', padding: 12, borderRadius: 6 }}>
        {loading && <div>Thinking...</div>}
        {error && <div style={{ color: 'red' }}>{error}</div>}
        {answer && <div>{answer}</div>}
        {!loading && !answer && !error && <div>Ask a question and the AI will answer using the section context.</div>}
      </div>
    </div>
  );
}
