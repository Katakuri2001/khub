import { useEffect, useState } from 'react';
import { getSetting, setSetting } from '../../api/settingsApi';
import { IconHelp, IconPlus, IconTrash, IconEdit, IconX } from '../../components/Icons';

const FALLBACK = [
  {
    id: 1,
    question: 'How do I enroll in a course?',
    answer:
      "Browse the course catalog, open a course, and click Enroll. You'll be guided through payment verification and gain access once approved.",
  },
];

const EMPTY_FORM = { question: '', answer: '' };

/**
 * Real FAQ manager — persists to the backend settings store
 * (key: "faqs") which the public FAQ section reads.
 */
export default function FaqManager() {
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    (async () => {
      try {
        const data = await getSetting('faqs');
        setFaqs(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Failed to load FAQs:', err);
        setError('Failed to load FAQs from server');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const persist = async (list) => {
    setSaving(true);
    setError('');
    try {
      await setSetting('faqs', list);
      setFaqs(list);
      setMessage('FAQs saved and live on the site.');
      setTimeout(() => setMessage(''), 2500);
    } catch (err) {
      setError(err.message || 'Failed to save FAQs');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.question.trim() || !form.answer.trim()) return;
    if (editingId != null) {
      persist(faqs.map((f) => (f.id === editingId ? { ...f, ...form } : f)));
    } else {
      persist([...faqs, { id: Date.now(), ...form }]);
    }
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
  };

  const handleDelete = (id) => {
    if (!window.confirm('Delete this FAQ? It will be removed from the live site.')) return;
    persist(faqs.filter((f) => f.id !== id));
  };

  return (
    <div className="card-futuristic">
      <div className="flex justify-between items-center mb-5 gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-xl bg-[#00CBB8]/15 text-[#00CBB8]"><IconHelp /></span>
          <h2 className="text-lg font-bold text-white font-Lexend">FAQ Management</h2>
        </div>
        <button
          onClick={() => { setShowForm((v) => !v); setEditingId(null); setForm(EMPTY_FORM); }}
          className="btn-neon inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm"
        >
          {showForm ? <IconX className="text-sm" /> : <IconPlus className="text-sm" />}
          {showForm ? 'Cancel' : 'Add FAQ'}
        </button>
      </div>

      <div
        className={`overflow-hidden transition-all duration-300 ${showForm ? 'max-h-[420px] mb-5' : 'max-h-0'}`}
      >
        <form onSubmit={handleSubmit} className="space-y-3 bg-white/[0.03] border border-white/10 rounded-xl p-4">
          <input
            value={form.question}
            onChange={(e) => setForm({ ...form, question: e.target.value })}
            placeholder="Question"
            className="khub-input"
            required
          />
          <textarea
            value={form.answer}
            onChange={(e) => setForm({ ...form, answer: e.target.value })}
            placeholder="Answer"
            rows={3}
            className="khub-input resize-none"
            required
          />
          <div className="flex items-center justify-end gap-2">
            {editingId != null && (
              <button type="button" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }} className="px-4 py-2 rounded-full border border-white/20 text-slate-300 text-sm hover:border-white/50 transition-colors">
                Cancel edit
              </button>
            )}
            <button type="submit" disabled={saving} className="btn-neon px-5 py-2 rounded-full text-sm disabled:opacity-50">
              {saving ? 'Saving…' : editingId != null ? 'Update FAQ' : 'Publish FAQ'}
            </button>
          </div>
        </form>
      </div>

      {message && <p className="mb-3 text-emerald-400 text-sm">{message}</p>}
      {error && <p className="mb-3 text-red-400 text-sm">{error}</p>}

      {loading ? (
        <div className="py-8 text-center text-slate-400">Loading FAQs…</div>
      ) : faqs.length === 0 ? (
        <div className="py-8 text-center text-slate-400 border border-dashed border-white/15 rounded-xl">
          No FAQs yet. Add one — it appears on the site instantly after saving.
        </div>
      ) : (
        <ul className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
          {faqs.map((faq) => (
            <li key={faq.id} className="bg-white/[0.03] border border-white/10 rounded-xl p-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-white text-sm line-clamp-2">{faq.question}</p>
                <p className="text-slate-400 text-xs mt-1 line-clamp-2">{faq.answer}</p>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button
                  onClick={() => { setEditingId(faq.id); setForm({ question: faq.question, answer: faq.answer }); setShowForm(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className="p-2 rounded-lg text-[#29B9E7] hover:bg-white/5 transition-colors"
                  title="Edit"
                >
                  <IconEdit className="text-sm" />
                </button>
                <button
                  onClick={() => handleDelete(faq.id)}
                  className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
                  title="Delete"
                >
                  <IconTrash className="text-sm" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
