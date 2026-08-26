import { useEffect, useState } from 'react';
import { getApiBase, authHeaders, normalizeList } from '../../api/request';
import { IconX, IconEye, IconCheck } from '../../components/Icons';

async function fetchNotifications() {
  const res = await fetch(`${getApiBase()}/notifications`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch notifications');
  const data = await res.json();
  return normalizeList(data) || [];
}

async function updateNotification(id, payload) {
  const res = await fetch(`${getApiBase()}/notifications/${id}`, {
    method: 'PUT',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Update failed' }));
    throw new Error(data.message || 'Update failed');
  }
  return normalizeList(await res.json());
}

async function seedDemoNotifications() {
  const res = await fetch(`${getApiBase()}/notifications/seed-demo`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to seed notifications');
  return res.json();
}

function NotificationItem({ notification, onView, onMarkHandled }) {
  const isTeacherApp = notification.type === 'teacher_application';
  const badgeClass = isTeacherApp
    ? 'from-cyan-500/20 to-blue-500/20 border-cyan-500/30'
    : 'from-gray-500/20 to-gray-600/20 border-gray-500/30';
  return (
    <div
      className={`bg-gradient-to-br ${badgeClass} rounded-xl p-4 border backdrop-blur-sm hover:border-cyan-400/50 transition-all duration-300`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-sm border ${isTeacherApp ? 'bg-cyan-500/20 text-[#00CBB8] border-cyan-500/30' : 'bg-gray-500/20 text-[#696984]/90 border-gray-500/30'}`}
          >
            {notification.type}
          </span>
          {!notification.handled ? (
            <span className="px-2 py-1 bg-yellow-500/20 text-yellow-400 text-xs rounded-full border border-yellow-500/30 animate-pulse">
              New
            </span>
          ) : (
            <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded-full border border-green-500/30">
              Handled
            </span>
          )}
        </div>
        <div className="flex items-center space-x-2 ml-4">
          {(notification.type === 'teacher_application' || notification.type === 'support') && (
            <button
              onClick={() => onView(notification)}
              className="p-2 bg-cyan-500/20 text-[#00CBB8] rounded-lg hover:bg-cyan-500/30 transition-colors"
              title="View details"
            >
              <IconEye />
            </button>
          )}
          {!notification.handled && (
            <button
              onClick={() => onMarkHandled(notification.id)}
              className="p-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors"
              title="Mark as handled"
            >
              <IconCheck />
            </button>
          )}
        </div>
      </div>
      <div className="text-[#2F327D] mt-2 line-clamp-2">{notification.message}</div>
      <div className="flex items-center justify-between mt-2">
        <div className="text-xs text-[#696984]/90">
          From: {notification.from || notification.fromEmail || 'Unknown'}
        </div>
        <div className="text-xs text-[#696984]/90">
          {new Date(notification.createdAt || notification.created_at).toLocaleDateString()}
        </div>
      </div>
    </div>
  );
}

function NotificationModal({ notification, isOpen, onClose, onMarkHandled }) {
  if (!isOpen || !notification) return null;
  let data = null;
  try {
    data = JSON.parse(notification.message);
  } catch {
    data = { message: notification.message };
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl border border-[#00CBB8]/30 w-full max-w-2xl p-6 shadow-2xl">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-[#2F327D]">Support Message</h2>
            <p className="text-[#696984]/90 text-sm">
              Received: {new Date(notification.createdAt || notification.created_at).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!notification.handled && (
              <button
                onClick={() => onMarkHandled(notification.id)}
                className="px-3 py-1 bg-green-500/20 text-green-400 rounded"
              >
                Mark handled
              </button>
            )}
            <button onClick={onClose} className="p-2 rounded bg-gray-700/50 text-[#696984] hover:text-[#2F327D]">
              <IconX />
            </button>
          </div>
        </div>
        <div className="bg-black/30 rounded p-4 border border-cyan-500/10">
          <div className="mb-3">
            <label className="text-sm text-[#696984]/90">Name</label>
            <div className="text-[#2F327D]">{data.name || 'Anonymous'}</div>
          </div>
          <div className="mb-3">
            <label className="text-sm text-[#696984]/90">Email</label>
            <div className="text-[#2F327D]">{data.email || 'Not provided'}</div>
          </div>
          <div className="mb-3">
            <label className="text-sm text-[#696984]/90">Message</label>
            <div className="text-[#475069] whitespace-pre-wrap">{data.message}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function useApplicationDetails(notification) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!notification) {
      setDetails(null);
      return;
    }
    setLoading(true);
    const parse = () => {
      const parts = (notification.message || '').split(' | ');
      const find = (key) =>
        parts.find((part) => part.startsWith(`${key}:`))?.replace(`${key}: `, '');
      let json = null;
      try {
        json = JSON.parse(notification.message);
      } catch {
        json = null;
      }
      if (json && typeof json === 'object' && json.name) return json;
      return {
        name: find('Name') || 'Unknown',
        profession: find('Profession') || 'Unknown',
        email: find('Email') || 'Unknown',
        phone: find('Phone') || 'Not provided',
        cvUrl: find('CV') || null,
      };
    };
    try {
      setDetails(parse());
    } catch {
      setDetails(null);
    } finally {
      setLoading(false);
    }
  }, [notification]);
  return { details, loading };
}

function TeacherApplicationModal({ notification, isOpen, onClose, onApprove, onReject }) {
  const [processing, setProcessing] = useState('');
  const { details, loading } = useApplicationDetails(notification);
  if (!isOpen || !notification) return null;
  const approve = async () => {
    setProcessing('approve');
    try {
      await onApprove(notification.id, details);
      onClose();
    } catch (err) {
      console.error('Failed to approve application:', err);
    } finally {
      setProcessing('');
    }
  };
  const reject = async () => {
    setProcessing('reject');
    try {
      await onReject(notification.id, details);
      onClose();
    } catch (err) {
      console.error('Failed to reject application:', err);
    } finally {
      setProcessing('');
    }
  };
  const Field = ({ label, value }) => (
    <div>
      <label className="text-sm text-[#696984]/90">{label}</label>
      <div className="text-[#2F327D] font-medium">{value || 'Not specified'}</div>
    </div>
  );
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl border border-[#00CBB8]/30 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-[#2F327D]/10 p-6 z-10">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
              Teacher Application Details
            </h2>
            <button
              onClick={onClose}
              aria-label="Close"
              className="text-[#696984]/90 hover:text-[#2F327D] transition-colors"
            >
              <IconX />
            </button>
          </div>
          <p className="text-[#696984]/90 text-sm mt-1">
            Received: {new Date(notification.createdAt || notification.created_at).toLocaleString()}
          </p>
        </div>
        <div className="p-6">
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block w-8 h-8 border-4 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
            </div>
          ) : details ? (
            <>
              <div className="bg-black/30 rounded-xl p-6 border border-cyan-500/10">
                <h3 className="text-lg font-semibold text-[#00CBB8] mb-4">Personal Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label="Full Name" value={details.name} />
                  <Field label="Email" value={details.email} />
                  <Field label="Phone" value={details.phone} />
                  <Field label="Country" value={details.country} />
                  <Field label="Profession" value={details.profession} />
                  <Field label="Current Job" value={details.current_job} />
                  <Field label="Years of Experience" value={details.years_experience} />
                </div>
              </div>
              <div className="bg-black/30 rounded-xl p-6 border border-cyan-500/10 mt-4">
                <h3 className="text-lg font-semibold text-[#00CBB8] mb-4 flex items-center">
                  Additional Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label="University/Major" value={details.university} />
                  <Field label="Social Media" value={details.social_media} />
                  <Field label="Other Platforms" value={details.other_platforms} />
                  <Field label="Preferred Class Types" value={details.class_types} />
                </div>
              </div>
              {details.cvUrl && (
                <a
                  href={details.cvUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center px-4 py-2 bg-cyan-500/20 text-[#00CBB8] rounded-lg hover:bg-cyan-500/30 transition-colors border border-cyan-500/30 mt-4"
                >
                  View CV/Portfolio
                </a>
              )}
              <div className="flex justify-end space-x-4 pt-6 border-t border-gray-700 mt-6">
                <button
                  onClick={reject}
                  disabled={processing === 'reject'}
                  className="px-6 py-3 bg-red-500/20 text-red-400 rounded-xl hover:bg-red-500/30 transition-all duration-300 border border-red-500/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                >
                  {processing === 'reject' ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-400 mr-2" />
                      Processing...
                    </>
                  ) : (
                    'Reject Application'
                  )}
                </button>
                <button
                  onClick={approve}
                  disabled={processing === 'approve'}
                  className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-500 text-white rounded-xl hover:from-cyan-600 hover:to-blue-600 transition-all duration-300 shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                >
                  {processing === 'approve' ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                      Processing...
                    </>
                  ) : (
                    'Approve Application'
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="text-center py-12">
              <p className="text-[#696984]/90">Failed to load application details</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminNotifications() {
  const [notes, setNotes] = useState([]);
  const [active, setActive] = useState(null);
  const [isOpen, setIsOpen] = useState(false);

  function load() {
    fetchNotifications().then(setNotes).catch(console.error);
  }

  useEffect(() => {
    load();
  }, []);

  const handleMarkHandled = (id) =>
    updateNotification(id, { handled: true })
      .then(() => load())
      .catch(console.error);

  const openNotification = (note) => {
    setActive(note);
    setIsOpen(true);
  };

  const approveApplication = async (id) => {
    try {
      await updateNotification(id, { handled: true, status: 'approved' });
      load();
    } catch (err) {
      console.error('Failed to approve application:', err);
    }
  };

  const rejectApplication = async (id) => {
    try {
      await updateNotification(id, { handled: true, status: 'rejected' });
      load();
    } catch (err) {
      console.error('Failed to reject application:', err);
    }
  };

  const closeModal = () => {
    setIsOpen(false);
    setActive(null);
  };

  const newCount = notes.filter((n) => !n.handled).length;

  return (
    <div className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-xl border border-[#00CBB8]/30 rounded-2xl p-6 shadow-2xl">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center space-x-3">
          <h2 className="text-2xl font-bold text-[#2F327D]">Notifications</h2>
          {newCount > 0 && (
            <span className="px-3 py-1 bg-cyan-500/20 text-[#00CBB8] rounded-full text-sm border border-cyan-500/30">
              {newCount} new
            </span>
          )}
        </div>
        <button
          className="px-4 py-2 bg-cyan-500/20 text-[#00CBB8] rounded-lg hover:bg-cyan-500/30 transition-colors border border-cyan-500/30"
          onClick={() =>
            seedDemoNotifications()
              .then(() => load())
              .catch(console.error)
          }
        >
          Seed Demo
        </button>
      </div>

      <div className="space-y-4">
        {notes.length === 0 ? (
          <div className="text-center py-12 bg-black/30 rounded-xl border border-cyan-500/10">
            <div className="text-[#696984]/90">
              <svg className="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              <p>No notifications yet</p>
            </div>
          </div>
        ) : (
          notes.map((note) => (
            <NotificationItem
              key={note.id}
              notification={note}
              onView={openNotification}
              onMarkHandled={handleMarkHandled}
            />
          ))
        )}
      </div>

      {active && active.type === 'teacher_application' && (
        <TeacherApplicationModal
          notification={active}
          isOpen={isOpen}
          onClose={closeModal}
          onApprove={approveApplication}
          onReject={rejectApplication}
        />
      )}
      {active && active.type === 'support' && (
        <NotificationModal
          notification={active}
          isOpen={isOpen}
          onClose={closeModal}
          onMarkHandled={handleMarkHandled}
        />
      )}
    </div>
  );
}