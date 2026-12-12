import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { confirmPasswordReset, requestPasswordReset } from '../api/authApi';

const PASSWORD_REQUIREMENTS = 'At least 12 characters with lowercase, uppercase, a number, and a symbol.';

export default function PasswordRecovery({ confirm = false }) {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (confirm && !token) {
      setError('This reset link is incomplete. Request a new password reset link.');
      return;
    }
    if (confirm && password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = confirm
        ? await confirmPasswordReset(token, password)
        : await requestPasswordReset(email.trim().toLowerCase());
      setMessage(result.message || (confirm ? 'Your password has been reset.' : 'If an account exists, reset instructions will be sent.'));
      if (confirm) {
        setPassword('');
        setConfirmPassword('');
      }
    } catch (requestError) {
      setError(requestError.message || 'We could not complete your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-animated flex items-center justify-center px-4 py-12">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.06] p-6 sm:p-8 shadow-[var(--khub-shadow-lg)]">
        <h1 className="font-Lexend text-2xl sm:text-3xl font-bold text-white">
          {confirm ? 'Choose a new password' : 'Reset your password'}
        </h1>
        <p className="mt-3 text-sm text-slate-300">
          {confirm ? PASSWORD_REQUIREMENTS : 'Enter the email address associated with your account.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
          {message && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">{message}</p>}

          {!confirm ? (
            <div>
              <label htmlFor="recovery-email" className="mb-2 block text-sm font-medium text-white">Email</label>
              <input
                id="recovery-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="khub-input"
              />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="new-password" className="mb-2 block text-sm font-medium text-white">New password</label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="khub-input"
                />
              </div>
              <div>
                <label htmlFor="confirm-password" className="mb-2 block text-sm font-medium text-white">Confirm new password</label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="khub-input"
                />
              </div>
            </>
          )}

          <button type="submit" disabled={submitting} className="btn-neon w-full rounded-full px-5 py-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50">
            {submitting ? 'Please wait...' : confirm ? 'Update password' : 'Send reset link'}
          </button>
        </form>

        <Link to="/login" className="mt-6 inline-block text-sm font-medium text-[#00CBB8] hover:text-white">
          Back to sign in
        </Link>
      </section>
    </main>
  );
}
