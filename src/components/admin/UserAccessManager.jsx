import React, { useState } from 'react';
import { requestJson } from '../../api/client';
import { createTeacher } from '../../api/teachersApi';

const ROLE_OPTIONS = [
  { value: 'user', label: 'User' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'sub-admin', label: 'Sub-admin' },
  { value: 'admin', label: 'Admin' }
];

export default function UserAccessManager() {
  const [form, setForm] = useState({
    username: '',
    name: '',
    email: '',
    password: '',
    role: 'user'
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');
    setLoading(true);

    try {
      await requestJson('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.username || form.name,
          name: form.name || form.username,
          email: form.email,
          password: form.password,
          role: form.role
        })
      });

      if (form.role === 'teacher') {
        await createTeacher({
          name: form.name || form.username,
          email: form.email,
          password: form.password,
          permitted: true
        });
      }

      setMessage(`Created ${form.role} account for ${form.email}.`);
      setForm({ username: '', name: '', email: '', password: '', role: form.role });
    } catch (err) {
      setError(err?.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white/5 p-4 rounded border border-white/10">
      <div className="text-white font-semibold">User Access Manager</div>
      <div className="text-sm text-white/70 mt-2">Create authenticated accounts for users, teachers, and sub-admins from the admin panel.</div>

      <form onSubmit={handleSubmit} className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="text-sm text-white/80 flex flex-col gap-1">
          <span>Display name</span>
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            className="px-3 py-2 rounded bg-white/5 text-white border border-white/10"
            placeholder="Jane Doe"
            required
          />
        </label>

        <label className="text-sm text-white/80 flex flex-col gap-1">
          <span>Username</span>
          <input
            name="username"
            value={form.username}
            onChange={handleChange}
            className="px-3 py-2 rounded bg-white/5 text-white border border-white/10"
            placeholder="jane"
            required
          />
        </label>

        <label className="text-sm text-white/80 flex flex-col gap-1">
          <span>Email</span>
          <input
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            className="px-3 py-2 rounded bg-white/5 text-white border border-white/10"
            placeholder="teacher@example.com"
            required
          />
        </label>

        <label className="text-sm text-white/80 flex flex-col gap-1">
          <span>Temporary password</span>
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            className="px-3 py-2 rounded bg-white/5 text-white border border-white/10"
            placeholder="StrongPassword123!"
            required
          />
        </label>

        <label className="text-sm text-white/80 flex flex-col gap-1 md:col-span-2">
          <span>Role</span>
          <select
            name="role"
            value={form.role}
            onChange={handleChange}
            className="px-3 py-2 rounded bg-white/5 text-white border border-white/10"
          >
            {ROLE_OPTIONS.map((role) => (
              <option key={role.value} value={role.value}>{role.label}</option>
            ))}
          </select>
        </label>

        <div className="md:col-span-2 flex items-center gap-3">
          <button type="submit" disabled={loading} className="px-3 py-2 rounded bg-green-600 text-white disabled:opacity-60">
            {loading ? 'Creating…' : 'Create account'}
          </button>
          {message && <div className="text-sm text-green-400">{message}</div>}
          {error && <div className="text-sm text-red-400">{error}</div>}
        </div>
      </form>
    </div>
  );
}
