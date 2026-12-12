import { useState, useEffect } from 'react';
import { fetchTeachingCalendar, createTeachingEvent, updateTeachingEvent, deleteTeachingEvent } from '../../api/calendarApi';

export default function TeachingCalendar({ user }) {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState({
    title: '',
    startsAt: '',
    endsAt: '',
    type: 'office_hours',
  });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTeachingCalendar()
      .then(setEvents)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await updateTeachingEvent(editingId, form);
        setEditingId(null);
      } else {
        await createTeachingEvent(form);
      }
      setForm({ title: '', startsAt: '', endsAt: '', type: 'office_hours' });
      const eventsRes = await fetchTeachingCalendar();
      setEvents(eventsRes || []);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleEdit = (event) => {
    setForm({ ...event });
    setEditingId(event.id);
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this event?')) return;
    try {
      await deleteTeachingEvent(id);
      setEvents(events.filter((e) => e.id !== id));
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) return <div className="text-white/50 p-4">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h2 className="text-white font-semibold text-lg mb-4">Teaching Calendar</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-white/50 mb-1">Event Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Office hours, meeting, etc."
              className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-white/50 mb-1">Start Time</label>
              <input
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-white/50 mb-1">End Time</label>
              <input
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-white/50 mb-1">Type</label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
            >
              <option value="office_hours">Office Hours</option>
              <option value="meeting">Meeting</option>
              <option value="class_session">Class Session</option>
              <option value="other">Other</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-lg bg-[#00CBB8] text-black font-bold hover:bg-[#5eeae4] transition-all"
          >
            {editingId ? 'Update Event' : 'Create Event'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm({ title: '', startsAt: '', endsAt: '', type: 'office_hours' });
              }}
              className="mt-2 w-full py-2 rounded-lg bg-white/10 text-white/70 hover:bg-white/20 transition-all"
            >
              Cancel
            </button>
          )}
        </form>
      </div>

      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h3 className="text-white font-semibold text-lg mb-4">Upcoming Events</h3>
        {events.length === 0 ? (
          <div className="text-white/50 text-center py-8">No events scheduled.</div>
        ) : (
          <div className="space-y-3">
            {events
              .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
              .map((e) => (
                <div key={e.id} className="p-4 bg-white/10 rounded-xl border border-white/10">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="text-white font-semibold">{e.title}</h4>
                    {editingId !== e.id && (
                      <button
                        onClick={() => handleEdit(e)}
                        className="text-xs text-[#00CBB8] hover:text-[#5eeae4]"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                  <div className="text-white/80 text-sm mb-2">
                    <span className="mr-2">{new Date(e.startsAt).toLocaleDateString()}</span>
                    <span className="mr-2">
                      {new Date(e.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-bold ${
                        e.type === 'office_hours'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : e.type === 'meeting'
                          ? 'bg-blue-500/20 text-blue-400'
                          : e.type === 'class_session'
                          ? 'bg-purple-500/20 text-purple-400'
                          : 'bg-gray-500/20 text-gray-400'
                      }`}
                    >
                      {e.type.replace('_', ' ')}
                    </span>
                  </div>
                  {editingId === e.id && (
                    <div className="mt-3">
                      <input
                        type="text"
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none mb-2"
                      />
                      <input
                        type="datetime-local"
                        value={form.startsAt}
                        onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                        className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none mb-2"
                      />
                      <input
                        type="datetime-local"
                        value={form.endsAt}
                        onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                        className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none mb-2"
                      />
                      <button
                        onClick={() => {
                          setForm({ ...form, id: e.id });
                          setForm({
                            title: form.title,
                            startsAt: form.startsAt,
                            endsAt: form.endsAt,
                            type: form.type,
                          });
                          updateTeachingEvent(e.id, form).then(() => {
                            setEditingId(null);
                            setForm({ title: '', startsAt: '', endsAt: '', type: 'office_hours' });
                            fetchTeachingCalendar().then(setEvents);
                          });
                        }}
                        className="w-full py-2 bg-[#00CBB8] text-black font-bold rounded hover:bg-[#5eeae4] transition-all"
                      >
                        Save Changes
                      </button>
                      <button
                        onClick={() => {
                          setEditingId(null);
                          setForm({ title: '', startsAt: '', endsAt: '', type: 'office_hours' });
                        }}
                        className="mt-2 w-full py-2 rounded-lg bg-white/10 text-white/70 hover:bg-white/20 transition-all"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
    </div>
  );
}
