import { useEffect, useState } from 'react';
import { getApiBase, authHeaders, normalizeList } from '../../api/request';
import { IconX } from '../../components/Icons';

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

function NotificationItem({ notification, onView, onMarkHandled }) {
  let parsed = null;
  try {
    parsed = JSON.parse(notification.message);
  } catch {
    parsed = { message: notification.message };
  }
  return (
    <div
      onClick={() => onView(notification)}
      className="bg-black/30 rounded-xl border border-cyan-500/10 p-4 hover:border-cyan-500/30 transition-colors cursor-pointer"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 bg-cyan-500/20 text-[#00CBB8] rounded-full text-sm border border-cyan-500/30">
            {notification.type}
          </span>
          {!notification.handled && (
            <span className="px-3 py-1 bg-cyan-500/20 text-[#00CBB8] rounded-full text-sm border border-cyan-500/30">
              New
            </span>
          )}
        </div>
        <div className="text-sm text-[#696984]/90">
          {new Date(notification.createdAt || notification.created_at).toLocaleString()}
        </div>
      </div>
      <div className="text-[#2F327D] font-medium">
        {parsed.name || notification.fromEmail || notification.type}
      </div>
      <div className="text-[#696984] text-sm mt-1">{parsed.message || notification.message}</div>
      <div className="mt-3 flex items-center gap-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onView(notification);
          }}
          className="px-3 py-1 bg-cyan-500/20 text-[#00CBB8] rounded text-sm"
        >
          View
        </button>
        {!notification.handled && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMarkHandled(notification.id);
            }}
            className="px-3 py-1 bg-green-500/20 text-green-400 rounded text-sm"
          >
            Mark handled
          </button>
        )}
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
      <div className="bg-white rounded-2xl border border-[#2F327D]/10 w-full max-w-2xl p-6 shadow-[var(--khub-shadow-lg)]">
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

function SupportList() {
  const [messages, setMessages] = useState([]);
  const [active, setActive] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const all = (await fetchNotifications()) || [];
      setMessages(all.filter((n) => n.type === 'support'));
    } catch (err) {
      console.error('Failed to load support messages', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openMessage = (msg) => {
    setActive(msg);
    setIsOpen(true);
  };

  const closeModal = () => {
    setActive(null);
    setIsOpen(false);
  };

  const markHandled = async (id) => {
    try {
      await updateNotification(id, { handled: true });
      await load();
      closeModal();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-bold">Support Messages</h3>
        <div className="flex items-center gap-2">
          <button onClick={load} className="px-3 py-1 bg-[#f6f8fc] rounded">
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-8 text-center text-[#696984]/90">Loading...</div>
      ) : messages.length === 0 ? (
        <div className="py-8 text-center text-[#696984]/90">No support messages</div>
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => (
            <div key={msg.id} onClick={() => openMessage(msg)}>
              <NotificationItem
                notification={msg}
                onView={() => openMessage(msg)}
                onMarkHandled={markHandled}
              />
            </div>
          ))}
        </div>
      )}

      <NotificationModal
        notification={active}
        isOpen={isOpen}
        onClose={closeModal}
        onMarkHandled={markHandled}
      />
    </>
  );
}

export default function AdminSupport() {
  return (
    <div className="min-h-screen w-full text-[#2F327D] bg-gradient-to-br from-[#030417] via-[#061032] to-[#081225]">
      <div className="container mx-auto px-4 sm:px-6 lg:px-12 mt-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#7ef2d6] to-[#8fd8ff]">
              Support Messages
            </h1>
            <p className="text-sm text-[#696984]">Manage user support requests</p>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
          <div className="p-6 bg-[#f6f8fc] rounded-2xl border border-[#2F327D]/10">
            <SupportList />
          </div>
        </div>
      </div>
    </div>
  );
}