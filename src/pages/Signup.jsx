import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signup } from '../api/authApi';
import { setAuthStorage, setStoredUser } from '../utils/auth';
import { IconArrowLeft, IconCheck, IconX } from '../components/Icons';

const ART = '/assets/Rectangle%20334-DpSLg7Iu.png';

const RULES = [
  { id: 'len', label: 'At least 12 characters', test: (p) => p.length >= 12 },
  { id: 'lower', label: 'A lowercase letter', test: (p) => /[a-z]/.test(p) },
  { id: 'upper', label: 'An uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { id: 'number', label: 'A number', test: (p) => /[0-9]/.test(p) },
  { id: 'special', label: 'A special character', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export default function Signup() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const passedRules = useMemo(() => RULES.filter((r) => r.test(password)).length, [password]);
  const strength = Math.min(4, Math.floor((passedRules / RULES.length) * 4));
  const allValid = passedRules === RULES.length;

  const strengthLabel = ['Too weak', 'Weak', 'Fair', 'Strong', 'Excellent'][strength];
  const strengthColor = [
    'from-red-500 to-red-400',
    'from-orange-500 to-amber-400',
    'from-yellow-500 to-lime-400',
    'from-emerald-500 to-teal-400',
    'from-cyan-500 to-blue-500',
  ][strength];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim()) return setError('Please enter a username.');
    if (!email.trim()) return setError('Please enter an email.');
    if (!allValid) return setError('Password does not meet all security requirements yet.');
    setSubmitting(true);
    try {
      const res = await signup(username.trim(), email.trim().toLowerCase(), password);
      const token = res?.token;
      const user = { ...(res.user || res), username: username.trim(), role: 'user' };
      setAuthStorage(token, user);
      setStoredUser(user);
      navigate('/');
    } catch (err) {
      setError(err?.message || 'Sign-up failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-animated flex items-center justify-center relative overflow-hidden py-10">
      <div className="absolute inset-0 z-0 pointer-events-none khub-hero-radial" aria-hidden="true" />
      <button
        type="button"
        onClick={() => navigate('/')}
        className="absolute top-6 left-6 z-20 flex items-center justify-center w-11 h-11 rounded-full bg-white border border-[#2F327D]/15 text-[#2F327D] shadow-md hover:border-[#00CBB8] hover:text-[#00CBB8] transition-colors"
        aria-label="Back to home"
      >
        <IconArrowLeft className="w-6 h-6" />
      </button>
      <div className="w-full max-w-5xl mx-auto px-4 relative z-10 fade-in-up">
        <div className="bg-white border border-[#2F327D]/10 rounded-3xl overflow-hidden shadow-[var(--khub-shadow-lg)] grid grid-cols-1 lg:grid-cols-2">
          <div className="p-8 lg:p-12">
            <div className="text-center mb-8">
              <h1 className="text-[#2F327D] text-3xl lg:text-4xl font-bold mb-1 font-Lexend">
                Join K-Hub
              </h1>
              <p className="text-[#696984] text-base font-Poppins">
                Create your account and unlock your future
              </p>
            </div>
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm font-medium">
                  {error}
                </div>
              )}
              <div>
                <label htmlFor="username" className="block text-[#2F327D] font-medium mb-2 text-sm font-Poppins">
                  Username
                </label>
                <input
                  type="text"
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="khub-input"
                  placeholder="Enter your username"
                  required
                />
              </div>
              <div>
                <label htmlFor="email" className="block text-[#2F327D] font-medium mb-2 text-sm font-Poppins">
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
                <label htmlFor="password" className="block text-[#2F327D] font-medium mb-2 text-sm font-Poppins">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 pr-20 glass-morphism border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-[#00CBB8]/50 focus:border-[#00CBB8] transition-all duration-300 hover:border-white/40"
                    placeholder="Create a strong password"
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
                <div className="mt-3">
                  <div className="flex gap-1.5">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="h-1.5 flex-1 rounded-full bg-[#eef1f7] overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${strengthColor} transition-all duration-500`}
                          style={{ width: password && i < strength ? '100%' : '0%' }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-1.5 text-xs text-[#696984]/80 font-Poppins">
                    {password ? `Strength: ${strengthLabel}` : 'Password strength'}
                  </div>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {RULES.map((rule) => {
                    const ok = rule.test(password);
                    return (
                      <li key={rule.id} className={`flex items-center gap-2 text-xs transition-colors duration-300 ${ok ? 'text-emerald-500' : 'text-[#696984]/60'}`}>
                        {ok ? <IconCheck className="text-sm" /> : <IconX className="text-sm" />}
                        {rule.label}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <button
                type="submit"
                disabled={submitting || !allValid}
                className="btn-neon w-full py-3 px-6 font-semibold rounded-full disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-300 font-Poppins"
              >
                {submitting ? 'Creating account...' : 'Create Account'}
              </button>
              <div className="text-center pt-2">
                <p className="text-[#696984] text-sm font-Poppins">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="text-[#00CBB8] hover:text-[#2F327D] font-semibold transition-colors duration-200"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            </form>
          </div>
          <div className="hidden lg:block relative">
            <img src={ART} alt="Knowledge illustration" className="absolute inset-0 w-full h-full object-cover opacity-90" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#252641]/90 via-transparent to-transparent" />
            <div className="absolute bottom-8 left-8 right-8">
              <div className="bg-white/95 backdrop-blur rounded-2xl p-5 shadow-lg float-animation">
                <div className="flex items-center gap-1 text-yellow-400 mb-2">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span key={i} className="text-lg">★</span>
                  ))}
                </div>
                <p className="text-[#2F327D] text-sm italic">“The most futuristic learning platform I have ever used.”</p>
                <p className="text-[#696984] text-xs mt-2">— 12,000+ learners already inside</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
