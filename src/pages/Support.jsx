import { useState } from 'react';
import { submitSupport } from '../api/supportApi';
import BackButton from '../components/common/BackButton';

export default function Support({ embedded = false }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState(null);
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('sending');
    setError('');
    setReference('');
    try {
      const result = await submitSupport({ name, email, message });
      setStatus('sent');
      setReference(result.reference || '');
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setStatus('error');
      setError(err.message || 'Failed to send your request. Try again later.');
    }
  };

  const content = (
        <div className="bg-white/[0.05] backdrop-blur-md border border-white/10 rounded-2xl p-6 sm:p-10 shadow-lg">
          <h1 className={`${embedded ? 'text-2xl' : 'text-4xl'} font-extrabold text-white mb-3`}>Contact Support</h1>
          <p className="text-slate-300 mb-6">
            Fill the form below and our support team will get back to you shortly.
          </p>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="support-name" className="block text-sm text-white mb-2 font-Poppins">Name</label>
              <input
                id="support-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-4 py-3 khub-input"
                maxLength={100}
                autoComplete="name"
                required
              />
            </div>
            <div>
              <label htmlFor="support-email" className="block text-sm text-white mb-2 font-Poppins">Email</label>
              <input
                id="support-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-3 khub-input"
                autoComplete="email"
                required
              />
            </div>
            <div>
              <label htmlFor="support-message" className="block text-sm text-white mb-2 font-Poppins">Message</label>
              <textarea
                id="support-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={6}
                placeholder="Describe your issue or question"
                className="w-full px-4 py-3 khub-input"
                maxLength={2000}
                required
              />
              <p className="mt-1 text-right text-xs text-slate-400">{message.length}/2000</p>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="submit"
                disabled={status === 'sending'}
                className="px-6 py-3 bg-gradient-to-r from-[#00F0D0] to-[#5B72EE] text-black font-semibold rounded-full shadow-md hover:scale-[1.02] transition"
              >
                {status === 'sending' ? 'Sending...' : 'Send'}
              </button>
              {status === 'error' && <span role="alert" className="text-red-400">{error}</span>}
              {status === 'sent' && (
                <span role="status" className="text-green-400">
                  Message sent. Reference: {reference || 'submitted'}.
                </span>
              )}
            </div>
          </form>
        </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0f172a] via-[#071033] to-[#061426] py-16">
      <div className="max-w-4xl mx-auto px-6 lg:px-12">
        <div className="mb-4">
          <BackButton />
        </div>
        {content}
      </div>
    </div>
  );
}