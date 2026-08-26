import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setUser } from '../utils/auth';
import { signIn as apiSignIn } from '../api/authApi';

/**
 * SignIn component
 * Props:
 *  - onSignIn(user) optional callback called with { username, email, role }
 *
 * Behavior:
 *  - Validates required fields (username, valid email, password >= 6)
 *  - Persists user object to localStorage under key 'khub_user'
 */
export default function SignIn({ onSignIn }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function isEmailAddress(value) {
    return /^\S+@\S+\.\S+$/.test(value);
  }

  const handleSubmit = (ev) => {
    ev.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (!isEmailAddress(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);

    // Call auth API (expects { token, user }) and persist token + user
    apiSignIn(email.trim().toLowerCase(), password)
      .then((resp) => {
        const userFromServer = resp.user || resp;
        const finalUser = {
          ...userFromServer,
          username: username.trim() || userFromServer.name || userFromServer.username || 'User',
          role: userFromServer.role || 'user'
        };
        setUser(finalUser);
        setLoading(false);
        if (typeof onSignIn === 'function') onSignIn(finalUser);
        navigate('/');
      })
      .catch((err) => {
        setLoading(false);
        setError(err?.message || 'Sign-in failed');
      });
  };

  return (
    <div className="max-w-md mx-auto p-8">
      <div className="relative backdrop-blur-lg bg-gradient-to-br from-white/10 to-white/5 rounded-2xl border border-white/20 shadow-[0_0_40px_rgba(8,_112,_184,_0.7)] p-8 overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute -top-10 -left-10 w-40 h-40 bg-blue-500/30 rounded-full blur-3xl animate-pulse"></div>
      <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-purple-500/30 rounded-full blur-3xl animate-pulse delay-1000"></div>

      <h2 className="text-3xl font-bold text-white mb-6 relative z-10 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">
        Sign In
      </h2>

      <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
        <div className="group">
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/20 transition-all duration-300"
          placeholder="Username"
          required
        />
        </div>

        <div className="group">
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/20 transition-all duration-300"
          placeholder="you@example.com"
          type="email"
          required
        />
        </div>

        <div className="group">
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/20 transition-all duration-300"
          placeholder="Password (min 6 chars)"
          type="password"
          required
        />
        </div>

        {error && <div className="text-sm text-red-400 font-medium">{error}</div>}

        <div className="flex items-center justify-between pt-2">
        <button
          type="submit"
          className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg text-white font-medium disabled:opacity-60 hover:shadow-lg hover:shadow-blue-500/30 transition-all duration-300 backdrop-blur-md relative overflow-hidden group"
          disabled={loading}
        >
          <span className="relative z-10">{loading ? 'Signing in...' : 'Sign In'}</span>
          <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-purple-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        </button>
        </div>
      </form>
      </div>
    </div>
  );
}