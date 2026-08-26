import { useEffect, useState } from 'react';
import { fetchAdminUsers, deleteAdminUser, deleteAdminTeacher, createSubAdmin } from '../../api/adminApi';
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

export default function SystemAccountsManager({ isSubadmin }) {
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [success, setSuccess] = useState('');
  const [subForm, setSubForm] = useState({ username: '', email: '', password: '' });
  const [teacherForm, setTeacherForm] = useState({ name: '', email: '' });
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

  async function handleCreateSubAdmin(e) {
    e.preventDefault();
    setSubmitting('sub');
    setError('');
    setSuccess('');
    try {
      await createSubAdmin(subForm);
      setSubForm({ username: '', email: '', password: '' });
      setSuccess('Sub-Admin created successfully!');
      setTimeout(() => setSuccess(''), 3000);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to create sub-admin');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateTeacher(e) {
    e.preventDefault();
    setSubmitting('teacher');
    setError('');
    setSuccess('');
    try {
      await createTeacher({ ...teacherForm, permitted: true });
      setTeacherForm({ name: '', email: '' });
      setSuccess('Teacher account created successfully!');
      setTimeout(() => setSuccess(''), 3000);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to create teacher');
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
        <div className="mt-6 flex gap-2 overflow-x-auto text-sm font-semibold">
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
              className="khub-input"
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
                  <div className="flex flex-col">
                    <span className="text-lg text-cyan-50 font-medium">{user.username}</span>
                    <span className="text-sm text-slate-300 font-mono">{user.email}</span>
                  </div>
                  {!isSubadmin && (
                    <button
                      onClick={() => handleDeleteUser(user.id)}
                      className="px-4 py-2 bg-red-900/20 hover:bg-red-600 text-red-500 hover:text-white border border-red-900/50 hover:border-transparent rounded-lg text-sm font-semibold transition-all opacity-0 group-hover:opacity-100"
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
                  <div className="flex flex-col">
                    <span className="text-lg text-purple-200 font-medium">{user.username}</span>
                    <span className="text-sm text-slate-300 font-mono">{user.email}</span>
                  </div>
                  {!isSubadmin && (
                    <button
                      onClick={() => handleDeleteUser(user.id)}
                      className="px-4 py-2 bg-red-900/20 hover:bg-red-600 text-red-500 hover:text-white border border-red-900/50 hover:border-transparent rounded-lg text-sm font-semibold transition-all opacity-0 group-hover:opacity-100"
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
                  <div className="flex flex-col">
                    <span className="text-lg text-amber-200 font-medium flex items-center gap-2">
                      {user.username}
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                        Admin
                      </span>
                    </span>
                    <span className="text-sm text-slate-300 font-mono">{user.email}</span>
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
                  <div className="flex flex-col">
                    <span className="text-lg text-emerald-200 font-medium">{teacher.name}</span>
                    <span className="text-sm text-slate-300 font-mono">
                      {teacher.user_email || 'No email bound'}
                    </span>
                  </div>
                  {!isSubadmin && (
                    <button
                      onClick={() => handleDeleteTeacher(teacher.id)}
                      className="px-4 py-2 bg-red-900/20 hover:bg-red-600 text-red-500 hover:text-white border border-red-900/50 hover:border-transparent rounded-lg text-sm font-semibold transition-all opacity-0 group-hover:opacity-100"
                    >
                      Delete Profile
                    </button>
                  )}
                </div>
              ))
            ))}
          {tab === 'create' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-white/[0.05] p-6 rounded-xl border border-white/10">
                <h3 className="text-xl font-bold text-emerald-300 mb-4">Create Teacher Profile</h3>
                <form onSubmit={handleCreateTeacher} className="space-y-4">
                  <input
                    placeholder="Name"
                    value={teacherForm.name}
                    onChange={(e) => setTeacherForm((p) => ({ ...p, name: e.target.value }))}
                    className="khub-input"
                    required
                  />
                  <input
                    placeholder="Linked User Email"
                    value={teacherForm.email}
                    onChange={(e) => setTeacherForm((p) => ({ ...p, email: e.target.value }))}
                    className="khub-input"
                    type="email"
                    required
                  />
                  <button
                    type="submit"
                    disabled={submitting === 'teacher'}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold transition-all shadow-[0_0_20px_rgba(5,150,105,0.4)]"
                  >
                    {submitting === 'teacher' ? 'Creating...' : 'Create Teacher'}
                  </button>
                </form>
              </div>
              <div className="bg-white/[0.05] p-6 rounded-xl border border-[#5B72EE]/15">
                <h3 className="text-xl font-bold text-purple-300 mb-4">Create Sub-Admin</h3>
                <form onSubmit={handleCreateSubAdmin} className="space-y-4">
                  <input
                    placeholder="Username"
                    value={subForm.username}
                    onChange={(e) => setSubForm((p) => ({ ...p, username: e.target.value }))}
                    className="khub-input"
                    required
                  />
                  <input
                    placeholder="Email"
                    value={subForm.email}
                    onChange={(e) => setSubForm((p) => ({ ...p, email: e.target.value }))}
                    className="khub-input"
                    type="email"
                    required
                  />
                  <input
                    placeholder="Password"
                    value={subForm.password}
                    onChange={(e) => setSubForm((p) => ({ ...p, password: e.target.value }))}
                    className="khub-input"
                    type="password"
                    required
                  />
                  <button
                    type="submit"
                    disabled={submitting === 'sub'}
                    className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-bold transition-all shadow-[0_0_20px_rgba(147,51,234,0.4)]"
                  >
                    {submitting === 'sub' ? 'Creating...' : 'Create Sub-Admin'}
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