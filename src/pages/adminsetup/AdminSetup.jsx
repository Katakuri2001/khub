import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAuthBase, fetchWithTimeout, authHeaders } from '../../api/request';
import { IconUser, IconSend, IconLock, IconCheck } from '../../components/Icons';

async function createAdminAccount(payload) {
  const res = await fetchWithTimeout(`${getAuthBase()}/create-admin`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create admin' }));
    throw new Error(data.message || 'Failed to create admin');
  }
  return res.json();
}

export default function AdminSetup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    adminKey: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.username.trim()) next.username = 'Username is required';
    if (form.email.trim()) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
        next.email = 'Please enter a valid email';
    } else {
      next.email = 'Email is required';
    }
    if (form.password) {
      if (form.password.length < 6) next.password = 'Password must be at least 6 characters';
    } else {
      next.password = 'Password is required';
    }
    if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match';
    if (form.adminKey.trim()) {
      if (form.adminKey.length < 8) next.adminKey = 'Invalid admin key';
    } else {
      next.adminKey = 'Admin key is required';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await createAdminAccount({
        username: form.username,
        email: form.email,
        password: form.password,
        adminKey: form.adminKey,
      });
      setSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (err) {
      setErrors({ submit: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (success)
    return (
      <div className="min-h-screen bg-animated text-[#2F327D] flex items-center justify-center">
        <div className="bg-white border border-[#2F327D]/10 shadow-[var(--khub-shadow-lg)] rounded-3xl p-8 text-center">
          <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <IconCheck className="text-3xl text-green-400" />
          </div>
          <h2 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent mb-4">
            Admin Account Created!
          </h2>
          <p className="text-[#696984] mb-6">
            Your admin account has been successfully created. You will be redirected to the login
            page.
          </p>
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400 mx-auto" />
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-animated text-[#2F327D] flex items-center justify-center">
      <div className="w-full max-w-md mx-auto px-4">
        <div className="bg-white border border-[#2F327D]/10 shadow-[var(--khub-shadow-lg)] rounded-3xl p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-cyan-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <IconUser className="text-3xl text-[#00CBB8]" />
            </div>
            <h2 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent mb-2">
              Create Admin Account
            </h2>
            <p className="text-[#696984] text-sm">Set up the first administrator for K_HUB</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-6">
            {errors.submit && (
              <div className="bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-3 rounded-lg text-sm">
                {errors.submit}
              </div>
            )}
            <div>
              <label className="block text-[#00CBB8] font-semibold mb-2">
                <IconUser className="inline mr-2" />
                Username
              </label>
              <input
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                className="khub-input text-[#2F327D] placeholder-gray-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 transition-all duration-300"
                placeholder="Enter admin username"
                required
              />
              {errors.username && <p className="text-red-400 text-sm mt-1">{errors.username}</p>}
            </div>
            <div>
              <label className="block text-[#00CBB8] font-semibold mb-2">
                <IconSend className="inline mr-2" />
                Email
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                className="khub-input text-[#2F327D] placeholder-gray-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 transition-all duration-300"
                placeholder="admin@khub.com"
                required
              />
              {errors.email && <p className="text-red-400 text-sm mt-1">{errors.email}</p>}
            </div>
            <div>
              <label className="block text-[#00CBB8] font-semibold mb-2">
                <IconLock className="inline mr-2" />
                Password
              </label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                className="khub-input text-[#2F327D] placeholder-gray-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 transition-all duration-300"
                placeholder="Enter secure password"
                required
              />
              {errors.password && <p className="text-red-400 text-sm mt-1">{errors.password}</p>}
            </div>
            <div>
              <label className="block text-[#00CBB8] font-semibold mb-2">
                <IconLock className="inline mr-2" />
                Confirm Password
              </label>
              <input
                type="password"
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleChange}
                className="khub-input text-[#2F327D] placeholder-gray-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 transition-all duration-300"
                placeholder="Confirm your password"
                required
              />
              {errors.confirmPassword && (
                <p className="text-red-400 text-sm mt-1">{errors.confirmPassword}</p>
              )}
            </div>
            <div>
              <label className="block text-[#00CBB8] font-semibold mb-2">
                <IconLock className="inline mr-2" />
                Admin Key
              </label>
              <input
                type="password"
                name="adminKey"
                value={form.adminKey}
                onChange={handleChange}
                className="khub-input text-[#2F327D] placeholder-gray-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 transition-all duration-300"
                placeholder="Enter admin setup key"
                required
              />
              {errors.adminKey && <p className="text-red-400 text-sm mt-1">{errors.adminKey}</p>}
              <p className="text-[#696984]/90 text-xs mt-2">
                This key is required for initial admin setup
              </p>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-semibold rounded-xl hover:from-cyan-600 hover:to-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-lg hover:shadow-cyan-500/25 flex items-center justify-center"
            >
              {submitting ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-3 h-5 w-5 text-[#2F327D]"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Creating Admin...
                </>
              ) : (
                'Create Admin Account'
              )}
            </button>
            <div className="text-center">
              <p className="text-[#696984]/90 text-sm">
                Already have an admin account?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="text-[#00CBB8] hover:text-[#00CBB8] transition-colors"
                >
                  Sign In
                </button>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}