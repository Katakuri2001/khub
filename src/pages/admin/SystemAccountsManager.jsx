import { useEffect, useState } from 'react';
import { fetchAdminUsers, deleteAdminUser, deleteAdminTeacher, createSubAdmin, createAdmin } from '../../api/adminApi';
import { listTeachers, createTeacher } from '../../api/teachersApi';

const searchIcon = (
  <svg
    className="absolute left-4 top-3.5 w-5 h-5 text-cyan-600"
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
    />
  </svg>
);

const inputCls =
  'h-11 w-full px-4 bg-white/[0.04] border border-white/10 rounded-lg text-white placeholder-slate-500 focus:border-[#00CBB8] focus:outline-none focus:ring-2 focus:ring-[#00CBB8]/20 transition';

export default function SystemAccountsManager({ isSubadmin }) {
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'teacher', adminKey: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setError('');
    try {
      const data = await fetchAdminUsers();
      setUsers(data || []);
      const teachersData = await listTeachers();
      setTeachers(Array.isArray(teachersData) ? teachersData : teachersData.results || []);
    } catch (err) {
      setError('Failed to load accounts. ' + err.message);
    }
  }

  async function handleDeleteUser(id) {
    if (confirm('Are you sure you want to permanently delete this account?'))
      try {
        await deleteAdminUser(id);
        setSuccess('Account deleted successfully.');
        setTimeout(() => setSuccess(''), 3000);
        await load();
      } catch (err) {
        setError('Delete failed: ' + err.message);
      }
  }

  async function handleDeleteTeacher(id) {
    if (confirm('Are you sure you want to permanently delete this teacher profile?'))
      try {
        await deleteAdminTeacher(id);
        setSuccess('Teacher profile deleted successfully.');
        setTimeout(() => setSuccess(''), 3000);
        await load();
      } catch (err) {
        setError('Delete failed: ' + err.message);
      }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');
    const { name, email, password, role, adminKey } = form;
    const emailOk = /\S+@\S+\.\S+/.test(email);
    if (!name.trim() || !emailOk) {
      setError('Name and a valid email are required');
      setSubmitting(false);
      return;
    }
    if ((role === 'subadmin' || role === 'admin') && password.length < 6) {
      setError('Password must be at least 6 characters for this role');
      setSubmitting(false);
      return;
    }
    if (role === 'admin' && !adminKey.trim()) {
      setError('Admin key is required to create an admin');
      setSubmitting(false);
      return;
    }
    try {
      if (role === 'teacher') {
        await createTeacher({ name: name.trim(), email: email.trim(), permitted: true });
        setSuccess('Teacher account created successfully!');
      } else if (role === 'subadmin') {
        await createSubAdmin({ username: name.trim(), email: email.trim(), password });
        setSuccess('Sub-Admin created successfully!');
      } else {
        await createAdmin({ username: name.trim(), email: email.trim(), password, adminKey: adminKey.trim() });
        setSuccess('Admin account created successfully!');
      }
      setForm({ name: '', email: '', password: '', role: 'teacher', adminKey: '' });
      setTimeout(() => setSuccess(''), 3000);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to create account');
    } finally {
      setSubmitting(false);
    }
  }

  const students = users.filter(
    (u) =>
      u.role === 'user' &&
      (u.username.toLowerCase().includes(query.toLowerCase()) ||
        u.email.toLowerCase().includes(query.toLowerCase())),
  );
  const admins = users.filter(
    (u) =>
      u.role === 'admin' &&
      (u.username.toLowerCase().includes(query.toLowerCase()) ||
        u.email.toLowerCase().includes(query.toLowerCase())),
  );
  const subadmins = users.filter(
    (u) =>
      u.role === 'subadmin' &&
      (u.username.toLowerCase().includes(query.toLowerCase()) ||
        u.email.toLowerCase().includes(query.toLowerCase())),
  );
  const teacherList = teachers.filter(
    (t) =>
      t.name.toLowerCase().includes(query.toLowerCase()) ||
      (t.user_email || '').toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="bg-[#0b0c10] border border-cyan-900/40 rounded-xl overflow-hidden shadow-[0_0_40px_rgba(6,182,212,0.1)]">
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 border-b border-cyan-900/40">
        <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400 tracking-tight">
          System Accounts Manager
        </h2>
        <p className="text-cyan-100/60 mt-2">
          Find, manage, and delete users, teachers, and assign sub-admin roles centrally.
        </p>
        {error && (
          <div className="mt-4 p-3 bg-red-900/30 text-red-400 border border-red-900/50 rounded-lg backdrop-blur-md">
            {error}
          </div>
        )}
        {success && (
          <div className="mt-4 p-3 bg-emerald-900/30 text-emerald-400 border border-emerald-900/50 rounded-lg backdrop-blur-md">
            {success}
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-2 text-sm font-semibold">
          {[
            { id: 'users', label: 'Students', count: students.length },
            { id: 'teachers', label: 'Teachers', count: teacherList.length },
            { id: 'subadmins', label: 'Sub-Admins', count: subadmins.length },
            { id: 'admins', label: 'Admins', count: admins.length },
            { id: 'create', label: '+ Create Role', count: null },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 rounded-full transition-all duration-300 ${tab === item.id ? 'btn-neon' : 'bg-white/[0.06] border border-white/15 text-slate-300 hover:border-[#00CBB8] hover:text-[#00CBB8]'}`}
            >
              {item.label}{' '}
              {item.count !== null && (
                <span className="ml-2 px-2 py-0.5 bg-black/30 rounded-full text-xs">
                  {item.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="p-6">
          {tab !== 'create' && (
            <div className="mb-6 relative">
              <input
                type="text"
                placeholder="Search by name or email..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-11 w-full pl-11 pr-4 bg-white/[0.04] border border-white/10 rounded-lg text-white placeholder-slate-500 focus:border-[#00CBB8] focus:outline-none focus:ring-2 focus:ring-[#00CBB8]/20 transition"
              />
              {searchIcon}
            </div>
          )}
        <div className="space-y-3">
          {tab === 'users' &&
            (students.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No students found.</p>
            ) : (
              students.map((user) => (
                <div
                  key={user.id}
                  className="group flex justify-between items-center p-4 bg-white/[0.05] hover:bg-white/[0.06] border border-transparent hover:border-[#00CBB8]/50 rounded-xl transition-all"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-lg text-cyan-50 font-medium">{user.username}</span>
                    <span className="text-sm text-slate-300 font-mono break-all min-w-0">{user.email}</span>
                  </div>
                  {!isSubadmin && (
                    <button
                      onClick={() => handleDeleteUser(user.id)}
                      className="px-4 py-2 bg-red-900/20 hover:bg-red-600 text-red-500 hover:text-white border border-red-900/50 hover:border-transparent rounded-lg text-sm font-semibold transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    >
                      Delete Account
                    </button>
                  )}
                </div>
              ))
            ))}
          {tab === 'subadmins' &&
            (subadmins.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No sub-admins found.</p>
            ) : (
              subadmins.map((user) => (
                <div
                  key={user.id}
                  className="group flex justify-between items-center p-4 bg-white/[0.05] hover:bg-white/[0.06] border border-transparent hover:border-[#5B72EE]/50 rounded-xl transition-all"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-lg text-purple-200 font-medium">{user.username}</span>
                    <span className="text-sm text-slate-300 font-mono break-all min-w-0">{user.email}</span>
                  </div>
                  {!isSubadmin && (
                    <button
                      onClick={() => handleDeleteUser(user.id)}
                      className="px-4 py-2 bg-red-900/20 hover:bg-red-600 text-red-500 hover:text-white border border-red-900/50 hover:border-transparent rounded-lg text-sm font-semibold transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    >
                      Revoke / Delete
                    </button>
                  )}
                </div>
              ))
            ))}
          {tab === 'admins' &&
            (admins.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No admin accounts found.</p>
            ) : (
              admins.map((user) => (
                <div
                  key={user.id}
                  className="group flex justify-between items-center p-4 bg-white/[0.05] hover:bg-white/[0.06] border border-transparent hover:border-amber-400/50 rounded-xl transition-all"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-lg text-amber-200 font-medium flex items-center gap-2">
                      {user.username}
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                        Admin
                      </span>
                    </span>
                    <span className="text-sm text-slate-300 font-mono break-all min-w-0">{user.email}</span>
                  </div>
                  {!isSubadmin && (
                    <span className="text-xs text-slate-500 italic">Protected</span>
                  )}
                </div>
              ))
            ))}
          {tab === 'teachers' &&
            (teacherList.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No teachers found.</p>
            ) : (
              teacherList.map((teacher) => (
                <div
                  key={teacher.id}
                  className="group flex justify-between items-center p-4 bg-white/[0.05] hover:bg-white/[0.06] border border-transparent hover:border-emerald-400/60 rounded-xl transition-all"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-lg text-emerald-200 font-medium">{teacher.name}</span>
                    <span className="text-sm text-slate-300 font-mono break-all min-w-0">
                      {teacher.user_email || 'No email bound'}
                    </span>
                  </div>
                  {!isSubadmin && (
                    <button
                      onClick={() => handleDeleteTeacher(teacher.id)}
                      className="px-4 py-2 bg-red-900/20 hover:bg-red-600 text-red-500 hover:text-white border border-red-900/50 hover:border-transparent rounded-lg text-sm font-semibold transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    >
                      Delete Profile
                    </button>
                  )}
                </div>
              ))
            ))}
          {tab === 'create' && (
            <div className="max-w-2xl">
              <div className="bg-white/[0.05] p-6 rounded-xl border border-[#00CBB8]/25 backdrop-blur-sm">
                <div className="mb-5 flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#00CBB8]" />
                  <h3 className="text-lg font-bold text-white">Create Account</h3>
                  <span className="text-xs text-slate-400">Choose a role and fill the details</span>
                </div>
                <form onSubmit={handleCreate} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Role</label>
                    <select
                      value={form.role}
                      onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="teacher">Teacher</option>
                      <option value="subadmin">Sub-Admin</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Name / Username</label>
                    <input
                      placeholder="Full name or username"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email</label>
                    <input
                      placeholder="email@domain.com"
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Password {form.role === 'teacher' ? '(optional)' : ''}
                    </label>
                    <input
                      placeholder={form.role === 'teacher' ? 'Optional' : 'Min 6 characters'}
                      type="password"
                      value={form.password}
                      onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  {form.role === 'admin' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">Admin Key</label>
                      <input
                        placeholder="Admin setup key"
                        type="password"
                        value={form.adminKey}
                        onChange={(e) => setForm((p) => ({ ...p, adminKey: e.target.value }))}
                        className={inputCls}
                        required
                      />
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#00CBB8] to-[#29B9E7] font-semibold text-[#06202b] transition disabled:opacity-50"
                  >
                    {submitting ? 'Creating...' : 'Create'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}