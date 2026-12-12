import { useState, useEffect } from 'react';
import { fetchAssignments, createAssignment, updateAssignment, deleteAssignment } from '../../api/assignmentsApi';
import { fetchCourses } from '../../api/coursesApi';

export default function AssignmentBuilder({ user }) {
  const [assignments, setAssignments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({
    courseId: '',
    title: '',
    instructions: '',
    dueDate: '',
    points: 100,
  });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([fetchAssignments(), fetchCourses()])
      .then(([assignmentsRes, coursesRes]) => {
        setAssignments(assignmentsRes || []);
        setCourses(coursesRes || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const myCourses = courses.filter(
    (c) => String(c.author || '').toLowerCase() === String(user?.email || '').toLowerCase()
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await updateAssignment(editingId, form);
        setEditingId(null);
      } else {
        await createAssignment(form);
      }
      setForm({ courseId: '', title: '', instructions: '', dueDate: '', points: 100 });
      // Refresh
      const assignmentsRes = await fetchAssignments();
      setAssignments(assignmentsRes || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEdit = (assignment) => {
    setForm({ ...assignment });
    setEditingId(assignment.id);
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this assignment?')) return;
    try {
      await deleteAssignment(id);
      setAssignments(assignments.filter((a) => a.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <div className="text-white/50 p-4">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h2 className="text-white font-semibold text-lg mb-4">Assignment Builder</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-white/50 mb-1">Course</label>
            <select
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
            >
              <option value="">Select a course</option>
              {myCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-white/50 mb-1">Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Assignment title"
              className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-white/50 mb-1">Instructions</label>
            <textarea
              value={form.instructions}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })}
              rows={3}
              placeholder="Assignment instructions..."
              className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-white/50 mb-1">Due Date</label>
              <input
                type="datetime-local"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-white/50 mb-1">Points</label>
              <input
                type="number"
                value={form.points}
                onChange={(e) => setForm({ ...form, points: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-lg bg-[#00CBB8] text-black font-bold hover:bg-[#5eeae4] transition-all"
          >
            {editingId ? 'Update Assignment' : 'Create Assignment'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm({ courseId: '', title: '', instructions: '', dueDate: '', points: 100 });
              }}
              className="mt-2 w-full py-2 rounded-lg bg-white/10 text-white/70 hover:bg-white/20 transition-all"
            >
              Cancel
            </button>
          )}
          {error && <div className="text-red-400 text-sm mt-2">{error}</div>}
        </form>
      </div>

      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h3 className="text-white font-semibold text-lg mb-4">Assignments</h3>
        {assignments.length === 0 ? (
          <div className="text-white/50 text-center py-8">No assignments yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-white/50 text-sm">
                  <th className="pb-3 px-4">Title</th>
                  <th className="pb-3 px-4">Course</th>
                  <th className="pb-3 px-4">Points</th>
                  <th className="pb-3 px-4">Due Date</th>
                  <th className="pb-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => {
                  const course = courses.find((c) => c.id === a.courseId);
                  return (
                    <tr key={a.id} className="border-b border-white/10">
                      <td className="py-3 px-4 text-white">{a.title}</td>
                      <td className="py-3 px-4 text-white/80">{course?.title || a.courseId}</td>
                      <td className="py-3 px-4 text-white/80">{a.points}</td>
                      <td className="py-3 px-4 text-white/80 text-sm">
                        {a.dueDate ? new Date(a.dueDate).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleEdit(a)}
                          className="px-3 py-1 bg-[#00CBB8]/20 text-[#00CBB8] rounded text-xs hover:bg-[#00CBB8]/40"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(a.id)}
                          className="ml-2 px-3 py-1 bg-red-500/20 text-red-400 rounded text-xs hover:bg-red-500/40"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
