import { useEffect, useState } from 'react';
import { fetchCourses } from '../../api/coursesApi';
import { createBundle } from '../../api/bundlesApi';
import { fetchSubscriptions } from '../../api/subscriptionsApi';

export default function AdminSubscriptions() {
  const [courses, setCourses] = useState([]);
  const [title, setTitle] = useState('');
  const [discount, setDiscount] = useState(20);
  const [selected, setSelected] = useState(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const data = await fetchCourses();
        setCourses(data || []);
      } catch (err) {
        console.error('Failed to load courses', err);
      }
    }
    load();
    const refresh = () => {
      (async () => {
        try {
          const data = await fetchCourses();
          setCourses(data || []);
        } catch (err) {
          console.warn('BundleForm refresh failed', err);
        }
      })();
    };
    window.addEventListener('khub:courseCreated', refresh);
    return () => window.removeEventListener('khub:courseCreated', refresh);
  }, []);

  function toggleCourse(id) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!title.trim()) return setError('Please enter a title');
    if (selected.size === 0) return setError('Select at least one course');
    const payload = {
      title: title.trim(),
      course_ids: Array.from(selected),
      discount_percent: Number(discount) || 0,
    };
    setSaving(true);
    try {
      await createBundle(payload);
      setError('Bundle created');
      setTitle('');
      setDiscount(20);
      setSelected(new Set());
    } catch (err) {
      setError(err.message || 'Failed to create bundle');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-[#f6f8fc] border border-[#2F327D]/10 rounded-xl p-6">
      <h3 className="text-lg font-semibold mb-4">Create Course Bundle</h3>
      {error && <div className="mb-3 text-sm text-yellow-300">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm mb-1">Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded bg-[#f6f8fc]"
          />
        </div>
        <div>
          <label className="block text-sm mb-1">Discount %</label>
          <input
            type="number"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            className="w-32 px-3 py-2 rounded bg-[#f6f8fc]"
          />
        </div>
        <div>
          <label className="block text-sm mb-2">Select Courses</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-auto">
            {courses.map((course) => (
              <label key={course.id} className="flex items-center gap-3 bg-white/3 p-2 rounded">
                <input
                  type="checkbox"
                  checked={selected.has(course.id)}
                  onChange={() => toggleCourse(course.id)}
                />
                <div>
                  <div className="font-medium">{course.title || course.name || course.username}</div>
                  <div className="text-sm text-[#696984]">Price: {course.price ?? 'N/A'}</div>
                </div>
              </label>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded text-white"
          >
            {saving ? 'Saving...' : 'Create Bundle'}
          </button>
        </div>
      </form>
    </div>
  );
}

function CourseEnrollments({ courseId }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchSubscriptions()
      .then((subs) => {
        if (alive) setStudents((subs || []).filter((s) => String(s.courseId) === String(courseId)));
      })
      .catch((err) => console.error('Failed to load enrollments', err))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [courseId]);

  return (
    <div className="bg-[#f6f8fc] border border-[#2F327D]/10 rounded-xl p-6">
      <h3 className="text-lg font-semibold mb-4">Course Enrollments</h3>
      {loading ? (
        <div className="text-[#696984]/90">Loading...</div>
      ) : students.length === 0 ? (
        <div className="text-[#696984]/90">No enrollments for this course.</div>
      ) : (
        <div className="space-y-3">
          {students.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 bg-white/3 p-3 rounded">
              <div>
                <div className="font-medium">{s.userEmail}</div>
                <div className="text-sm text-[#696984]">
                  {s.paymentPlan} • {new Date(s.createdAt).toLocaleString()}
                </div>
              </div>
              <span className={`px-2 py-1 text-xs rounded-full ${s.active ? 'bg-green-600/20 text-green-300' : 'bg-yellow-600/20 text-yellow-300'}`}>
                {s.active ? 'Active' : 'Pending'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}