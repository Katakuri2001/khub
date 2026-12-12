import { useState, useEffect } from 'react';
import { fetchCourseAnnouncements, createCourseAnnouncement, updateCourseAnnouncement, deleteCourseAnnouncement } from '../../api/announcementsApi';
import { fetchCourses } from '../../api/coursesApi';

export default function CourseAnnouncements({ user }) {
  const [courses, setCourses] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [form, setForm] = useState({ courseId: '', title: '', content: '' });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCourses()
      .then((coursesRes) => {
        setCourses(coursesRes || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const myCourses = courses.filter(
    (c) => String(c.author || '').toLowerCase() === String(user?.email || '').toLowerCase()
  );

  useEffect(() => {
    if (!selectedCourse) return;
    setLoading(true);
    fetchCourseAnnouncements(selectedCourse.id)
      .then(setAnnouncements)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedCourse]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await updateCourseAnnouncement(selectedCourse.id, editingId, form);
        setEditingId(null);
      } else {
        await createCourseAnnouncement(form);
      }
      setForm({ courseId: '', title: '', content: '' });
      const announcementsRes = await fetchCourseAnnouncements(selectedCourse.id);
      setAnnouncements(announcementsRes || []);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleEdit = (announcement) => {
    setForm({ ...announcement });
    setEditingId(announcement.id);
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this announcement?')) return;
    try {
      await deleteCourseAnnouncement(selectedCourse.id, id);
      setAnnouncements(announcements.filter((a) => a.id !== id));
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) return <div className="text-white/50 p-4">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h2 className="text-white font-semibold text-lg mb-4">Course Announcements</h2>
        <div className="flex gap-4 mb-4">
          <select
            value={selectedCourse?.id || ''}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedCourse(id ? courses.find((c) => c.id === id) : null);
            }}
            className="px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
          >
            <option value="">Select a course</option>
            {myCourses.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
          {myCourses.length === 0 && (
            <div className="text-xs text-white/50">No courses assigned</div>
          )}
        </div>
      </div>

      {selectedCourse && (
        <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
          <form onSubmit={handleSubmit} className="space-y-4">
            <h3 className="text-white font-semibold text-lg mb-4">
              Announcements for {selectedCourse.title}
            </h3>
            <div>
              <label className="block text-xs text-white/50 mb-1">Title</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Announcement title"
                className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-white/50 mb-1">Content</label>
              <textarea
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                rows={3}
                placeholder="Announcement content..."
                className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-lg bg-[#00CBB8] text-black font-bold hover:bg-[#5eeae4] transition-all"
            >
              {editingId ? 'Update Announcement' : 'Create Announcement'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm({ courseId: '', title: '', content: '' });
                }}
                className="mt-2 w-full py-2 rounded-lg bg-white/10 text-white/70 hover:bg-white/20 transition-all"
              >
                Cancel
              </button>
            )}
          </form>
          {announcements.length > 0 && (
            <div className="mt-6">
              <h3 className="text-white font-semibold text-lg mb-4">All Announcements</h3>
              <div className="space-y-3">
                {announcements.map((a) => (
                  <div key={a.id} className="p-4 bg-white/10 rounded-xl border border-white/10">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="text-white font-semibold">{a.title}</h4>
                      {editingId === a.id && (
                        <button
                          onClick={() => {
                            setEditingId(null);
                            setForm({ courseId: '', title: '', content: '' });
                          }}
                          className="text-xs text-gray-400 hover:text-white"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    <p className="text-white/80 text-sm mb-2">{a.content}</p>
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-white/50">
                        {new Date(a.createdAt).toLocaleDateString()}
                      </span>
                      <div className="flex gap-2">
                        {editingId !== a.id && (
                          <button
                            onClick={() => handleEdit(a)}
                            className="px-3 py-1 bg-[#00CBB8]/20 text-[#00CBB8] rounded text-xs hover:bg-[#00CBB8]/40"
                          >
                            Edit
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(a.id)}
                          className="px-3 py-1 bg-red-500/20 text-red-400 rounded text-xs hover:bg-red-500/40"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
        </div>
            )}
        </div>
          )}
    </div>
  );
}
