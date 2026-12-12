import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signin } from '../api/authApi';
import { setAuthStorage, setStoredUser, getStoredUser } from '../utils/auth';
import { useAuth } from '../hooks/useAuth';
import { IconArrowLeft } from '../components/Icons';

function isAdminUser(user) {
  if (!user) return false;
  const role = String(user.role || user.roleName || '').toLowerCase();
  return (
    user.isAdmin ||
    role === 'admin' ||
    role === 'subadmin' ||
    (Array.isArray(user.roles) &&
      user.roles.some((r) => String(r).toLowerCase() === 'admin' || String(r).toLowerCase() === 'subadmin'))
  );
}

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { setUserContext } = useAuth();

  useEffect(() => {
    const stored = getStoredUser();
    if (!stored) return;
    const role = String(stored.role || '').toLowerCase();
    if (role === 'admin' || role === 'subadmin') {
      navigate('/admin', { replace: true });
      return;
    }
    if (role === 'teacher') {
      navigate('/teacher', { replace: true });
      return;
    }
    navigate('/user-dashboard', { replace: true });
  }, [navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!email.trim()) return setError('Please enter an email.');
    if (!password) return setError('Please enter a password.');
    setSubmitting(true);
    try {
      const res = await signin(email.trim().toLowerCase(), password);
      const token = res?.token;
      const user = { ...(res.user || res) };
      setAuthStorage(token, user);
      setStoredUser(user);
      if (setUserContext && typeof setUserContext === 'function') setUserContext(user);
      if (isAdminUser(user)) {
        navigate('/admin', { replace: true });
        return;
      }
      if ((user.role || '').toLowerCase() === 'teacher') {
        navigate('/teacher', { replace: true });
        return;
      }
      navigate('/user-dashboard', { replace: true });
    } catch (err) {
      const msg = err?.message || 'Sign-in failed';
      if (
        msg.toLowerCase().includes('network') ||
        msg.toLowerCase().includes('unreachable') ||
        msg.toLowerCase().includes('could not')
      ) {
        setError('Authentication server unreachable. Please check your connection and try again.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-animated flex items-center justify-center relative overflow-hidden">
      <div
        className="absolute inset-0 z-0 pointer-events-none khub-hero-radial"
        aria-hidden="true"
      />
      <button
        type="button"
        onClick={() => navigate('/')}
        className="absolute top-6 left-6 z-20 flex items-center justify-center w-11 h-11 rounded-full bg-white/[0.06] border border-white/15 text-white shadow-md hover:border-[#00CBB8] hover:text-[#00CBB8] transition-colors"
        aria-label="Back to home"
      >
        <IconArrowLeft className="w-6 h-6" />
      </button>
      <div className="w-full max-w-md mx-auto px-4 relative z-10 fade-in-up">
        <div className="bg-white/[0.06] border border-white/10 rounded-3xl p-8 shadow-[var(--khub-shadow-lg)]">
          <div className="text-center mb-8">
            <img src="/assets/Group%20111-DBo5oW6Z.png" alt="K-Hub" className="w-16 h-16 object-contain rounded-full mx-auto mb-4" />
            <h1 className="text-white text-3xl font-bold mb-1 font-Lexend">Welcome Back</h1>
            <p className="text-slate-300 text-base font-Poppins">Sign in to continue to K-Hub</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-6" noValidate={false}>
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm font-medium">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="email" className="block text-white font-medium mb-2 font-Poppins">
                Email
              </label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="khub-input"
                placeholder="Enter your email"
                required
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-white font-medium mb-2 font-Poppins">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="khub-input pr-20"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#49BBBD] hover:text-[#00CBB8] transition-colors uppercase tracking-wide"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigate('/forgot-password')}
                className="text-[#49BBBD] hover:text-[#00CBB8] text-sm font-medium transition-colors duration-200"
              >
                Forgot password?
              </button>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="btn-neon w-full py-3 px-6 font-semibold rounded-full disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 font-Poppins"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
            <div className="text-center pt-2">
              <p className="text-slate-300 text-sm font-Poppins">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/signup')}
                  className="text-[#00CBB8] hover:text-white font-semibold transition-colors duration-200"
                >
                  Sign Up
                </button>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}