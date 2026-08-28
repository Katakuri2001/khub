import { useState } from 'react';
import { submitSupport } from '../api/supportApi';
import BackButton from '../components/common/BackButton';

export default function Support() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('sending');
    try {
      await submitSupport({ name, email, message });
      setStatus('sent');
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0f172a] via-[#071033] to-[#061426] py-16">
      <div className="max-w-4xl mx-auto px-6 lg:px-12">
        <div className="mb-4">
          <BackButton />
        </div>
        <div className="bg-white/[0.05] backdrop-blur-md border border-white/10 rounded-2xl p-10 shadow-lg">
          <h1 className="text-4xl font-extrabold text-white mb-3">Contact Support</h1>
          <p className="text-slate-300 mb-6">
            Fill the form below and our support team will get back to you shortly.
          </p>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm text-white mb-2 font-Poppins">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-4 py-3 khub-input"
              />
            </div>
            <div>
              <label className="block text-sm text-white mb-2 font-Poppins">Email</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-3 khub-input"
              />
            </div>
            <div>
              <label className="block text-sm text-white mb-2 font-Poppins">Message</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={6}
                placeholder="Describe your issue or question"
                className="w-full px-4 py-3 khub-input"
              />
            </div>
            <div className="flex items-center gap-4">
              <button
                type="submit"
                className="px-6 py-3 bg-gradient-to-r from-[#00F0D0] to-[#5B72EE] text-black font-semibold rounded-full shadow-md hover:scale-[1.02] transition"
              >
                Send
              </button>
              {status === 'sending' && <span className="text-slate-300">Sending...</span>}
              {status === 'error' && <span className="text-red-400">Failed to send. Try again later.</span>}
              {status === 'sent' && <span className="text-green-400">Message sent — thank you!</span>}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}