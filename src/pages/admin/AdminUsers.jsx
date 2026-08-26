import { useEffect, useState } from 'react';
import { IconHelp, IconPlus, IconEdit, IconTrash } from '../../components/Icons';

const FAQ_CATEGORIES = [
  { value: 'general', label: 'General' },
  { value: 'enrollment', label: 'Enrollment' },
  { value: 'payment', label: 'Payment' },
  { value: 'access', label: 'Access' },
  { value: 'certificates', label: 'Certificates' },
  { value: 'technical', label: 'Technical' },
];

const INITIAL_FAQS = [
  {
    id: 1,
    question: 'How do I enroll in a course?',
    answer:
      "Simply browse our course catalog, select the course you're interested in, and click the 'Enroll Now' button.",
    category: 'enrollment',
  },
  {
    id: 2,
    question: 'Can I access courses offline?',
    answer:
      'Currently, our courses require an internet connection to stream video content.',
    category: 'access',
  },
  {
    id: 3,
    question: 'What payment methods do you accept?',
    answer:
      'We accept all major credit cards, debit cards, PayPal, and various digital payment methods.',
    category: 'payment',
  },
  {
    id: 4,
    question: 'Do you offer certificates?',
    answer:
      "Yes! Upon successful completion of a course, you'll receive a verified certificate.",
    category: 'certificates',
  },
  {
    id: 5,
    question: 'Can I get a refund?',
    answer: 'We offer a 30-day money-back guarantee for most courses.',
    category: 'payment',
  },
  {
    id: 6,
    question: 'How long do I have access to courses?',
    answer: 'Once you purchase a course, you get lifetime access!',
    category: 'access',
  },
];

export default function AdminUsers() {
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ question: '', answer: '', category: 'general' });

  useEffect(() => {
    loadFaqs();
  }, []);

  const loadFaqs = async () => {
    try {
      setFaqs(INITIAL_FAQS);
    } catch (err) {
      console.error('Failed to load FAQs:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editing) setFaqs(faqs.map((f) => (f.id === editing.id ? { ...f, ...form } : f)));
    else setFaqs([...faqs, { id: Date.now(), ...form }]);
    setForm({ question: '', answer: '', category: 'general' });
    setEditing(null);
    setShowForm(false);
  };

  const startEdit = (faq) => {
    setEditing(faq);
    setForm({ question: faq.question, answer: faq.answer, category: faq.category });
    setShowForm(true);
  };

  const handleDelete = (id) => {
    window.confirm('Are you sure you want to delete this FAQ?') &&
      setFaqs(faqs.filter((f) => f.id !== id));
  };

  const cancelForm = () => {
    setForm({ question: '', answer: '', category: 'general' });
    setEditing(null);
    setShowForm(false);
  };

  if (loading)
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );

  return (
    <div className="bg-[#f6f8fc] backdrop-blur-sm border border-[#2F327D]/10 rounded-xl p-6">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-3">
          <IconHelp className="text-blue-400 text-xl" />
          <h2 className="text-xl font-bold text-[#2F327D]">FAQ Management</h2>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-[#2F327D] rounded-lg hover:bg-blue-700 transition"
        >
          <IconPlus />
          Add FAQ
        </button>
      </div>

      {showForm && (
        <div className="mb-6 bg-[#f6f8fc] border border-[#2F327D]/10 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-[#2F327D] mb-4">
            {editing ? 'Edit FAQ' : 'Add New FAQ'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#696984] mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 bg-[#eef1f7] border border-[#2F327D]/10 rounded-lg text-[#2F327D] focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {FAQ_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value} className="bg-gray-800">
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#696984] mb-1">Question</label>
              <input
                type="text"
                value={form.question}
                onChange={(e) => setForm({ ...form, question: e.target.value })}
                className="w-full px-3 py-2 bg-[#eef1f7] border border-[#2F327D]/10 rounded-lg text-[#2F327D] placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter your question..."
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#696984] mb-1">Answer</label>
              <textarea
                value={form.answer}
                onChange={(e) => setForm({ ...form, answer: e.target.value })}
                className="w-full px-3 py-2 bg-[#eef1f7] border border-[#2F327D]/10 rounded-lg text-[#2F327D] placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 h-24 resize-none"
                placeholder="Enter your answer..."
                required
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                className="px-4 py-2 bg-green-600 text-[#2F327D] rounded-lg hover:bg-green-700 transition"
              >
                {editing ? 'Update' : 'Create'} FAQ
              </button>
              <button
                type="button"
                onClick={cancelForm}
                className="px-4 py-2 bg-gray-600 text-[#2F327D] rounded-lg hover:bg-gray-700 transition"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-3">
        {faqs.length === 0 ? (
          <div className="text-center py-8 text-[#696984]/90">
            <IconHelp className="text-4xl mx-auto mb-3 opacity-50" />
            <p>No FAQs found. Create your first FAQ!</p>
          </div>
        ) : (
          faqs.map((faq) => (
            <div
              key={faq.id}
              className="bg-[#f6f8fc] border border-[#2F327D]/10 rounded-lg p-4 hover:bg-[#f6f8fc] transition"
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="px-2 py-1 bg-blue-600/20 text-blue-300 text-xs rounded-full">
                      {FAQ_CATEGORIES.find((c) => c.value === faq.category)?.label || faq.category}
                    </span>
                    <h3 className="font-semibold text-[#2F327D]">{faq.question}</h3>
                  </div>
                  <p className="text-[#696984] text-sm">{faq.answer}</p>
                </div>
                <div className="flex gap-2 ml-4">
                  <button
                    onClick={() => startEdit(faq)}
                    className="p-2 text-blue-400 hover:bg-blue-600/20 rounded transition"
                    title="Edit FAQ"
                  >
                    <IconEdit />
                  </button>
                  <button
                    onClick={() => handleDelete(faq.id)}
                    className="p-2 text-red-400 hover:bg-red-600/20 rounded transition"
                    title="Delete FAQ"
                  >
                    <IconTrash />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mt-6 pt-4 border-t border-[#2F327D]/10">
        <p className="text-sm text-[#696984]/90">
          Total FAQs: <span className="text-[#2F327D] font-semibold">{faqs.length}</span>
        </p>
      </div>
    </div>
  );
}