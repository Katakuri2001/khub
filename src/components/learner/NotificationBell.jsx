import { useState, useEffect } from 'react';
import { IconBell } from '../Icons';
import { fetchWithTimeout, authHeaders, getApiBase } from '../../api/request';

export default function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const res = await fetchWithTimeout(`${getApiBase()}/notifications`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        const unread = list.filter((n) => !n.handled).length;
        setUnreadCount(unread);
        setNotifications(list.slice(0, 5));
      }
    } catch (err) {
      console.error('Failed to load notifications', err);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id) => {
    try {
      await fetchWithTimeout(`${getApiBase()}/notifications/${id}/read`, {
        method: 'POST',
        headers: authHeaders(true),
        credentials: 'include',
      });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, handled: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark as read', err);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setDropdownOpen(!dropdownOpen)}
        className="relative p-2 rounded-full text-white/40 hover:text-white hover:bg-white/10 transition-all"
        aria-label={`Notifications (${unreadCount} unread)`}
      >
        <IconBell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {dropdownOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white/5 border border-white/10 rounded-xl shadow-2xl backdrop-blur-md z-50">
          <div className="p-3 border-b border-white/10">
            <h3 className="text-sm font-semibold text-white">Notifications</h3>
            <p className="text-xs text-slate-400">{unreadCount} unread</p>
          </div>
          {loading ? (
            <div className="p-3 text-xs text-slate-400">Loading...</div>
          ) : notifications.length === 0 ? (
            <div className="p-3 text-xs text-slate-400 text-center">No notifications</div>
          ) : (
            <div className="max-h-60 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => markAsRead(n.id)}
                  className={`p-3 border-b border-white/5 cursor-pointer hover:bg-white/5 transition-colors ${
                    !n.handled ? 'bg-white/5' : ''
                  }`}
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-xs font-medium text-slate-300">{n.type}</span>
                    <span className="text-xs text-slate-500">{new Date(n.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-2">{typeof n.message === 'string' ? n.message : n.message?.message || ''}</p>
                  {!n.handled && (
                    <span className="text-[10px] text-[#00CBB8] mt-1">Mark as read</span>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="p-2 border-t border-white/10">
            <button
              onClick={() => {
                loadNotifications();
                setDropdownOpen(false);
              }}
              className="w-full px-3 py-2 text-xs text-[#00CBB8] hover:bg-white/5 rounded"
            >
              View all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
