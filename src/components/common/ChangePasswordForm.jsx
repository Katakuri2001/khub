import { useState } from 'react';
import { changePassword } from '../../api/authApi';
import { IconLock } from '../Icons';

const inputCls =
  'h-11 w-full px-4 bg-white/[0.04] border border-white/10 rounded-lg text-white placeholder-slate-500 focus:border-[#00CBB8] focus:outline-none focus:ring-2 focus:ring-[#00CBB8]/20 transition';

export default function ChangePasswordForm({ className = '' }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (
      next.length < 12 ||
      !/[a-z]/.test(next) ||
      !/[A-Z]/.test(next) ||
      !/[0-9]/.test(next) ||
      !/[^A-Za-z0-9]/.test(next)
    ) {
      setError(
        'New password must be at least 12 characters and include lower/upper case, a number, and a special character',
      );
      return;
    }
    if (next !== confirm) {
      setError('New passwords do not match');
      return;
    }
    setBusy(true);
    try {
      await changePassword(current, next);
      setSuccess('Password changed successfully.');
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      setError(err.message || 'Failed to change password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`bg-white/[0.05] border border-white/10 rounded-2xl p-6 ${className}`}>
      <div className="flex items-center gap-2 mb-4">
        <IconLock className="text-[#00CBB8] w-5 h-5" />
        <h3 className="text-lg font-semibold text-white">Change Password</h3>
      </div>
      <p className="text-slate-400 text-sm mb-4">
        Use a strong password (12+ characters with upper, lower, number and symbol).
      </p>
      {error && (
        <div className="mb-3 p-3 bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-lg">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-3 p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm rounded-lg">
          {success}
        </div>
      )}
      <form onSubmit={submit} className="space-y-3">
        <input
          type="password"
          placeholder="Current password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          className={inputCls}
          required
        />
        <input
          type="password"
          placeholder="New password (min 12 chars)"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          className={inputCls}
          required
        />
        <input
          type="password"
          placeholder="Confirm new password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={inputCls}
          required
        />
        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#00CBB8] to-[#29B9E7] font-semibold text-[#06202b] transition disabled:opacity-50"
        >
          {busy ? 'Updating…' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
