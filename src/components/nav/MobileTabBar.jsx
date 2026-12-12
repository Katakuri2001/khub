import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { getStoredUser } from '../../utils/auth';
import { IconHome, IconGrid, IconBook, IconUser, IconSearch } from '../Icons';

/* Bottom tab bar for the core student loop on phones/tablets.
   Hidden on lg+ and on admin/teacher/auth surfaces. */
export default function MobileTabBar() {
  const location = useLocation();
  const user = getStoredUser();
  const role = String(user?.role || '').toLowerCase();

  const accountPath = user
    ? role === 'admin' || role === 'subadmin'
      ? '/admin'
      : role === 'teacher'
        ? '/teacher'
        : '/user-dashboard'
    : '/LoginForm';

  // Hide on admin / teacher / setup / auth screens
  const hidden = /^\/(admin|teacher|admin-setup|LoginForm|login|signup)\b/.test(
    location.pathname,
  );

  useEffect(() => {
    if (hidden) {
      document.body.classList.remove('has-tabbar');
      return;
    }
    document.body.classList.add('has-tabbar');
    return () => document.body.classList.remove('has-tabbar');
  }, [hidden]);

  if (hidden) return null;

  const items = [
    { to: '/', label: 'Home', Icon: IconHome, end: true },
    { to: '/Course', label: 'Courses', Icon: IconGrid },
    { to: '/Course', label: 'Search', Icon: IconSearch, hash: '#search' },
    { to: '/my-courses', label: 'My Courses', Icon: IconBook },
    { to: accountPath, label: 'Account', Icon: IconUser },
  ];

  const base =
    'tap flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-Poppins font-medium transition-colors';
  const activeCls = 'text-[#00CBB8]';
  const idleCls = 'text-slate-400 hover:text-slate-200';

  return createPortal(
    <nav
      aria-label="Mobile primary"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-[#0b0f1e]/95 backdrop-blur-xl shadow-[0_-8px_30px_rgba(0,0,0,0.45)] tabbar-safe"
    >
      <div className="flex items-stretch">
        {items.map(({ to, label, Icon, end, hash }) => {
          if (hash) {
            return (
              <Link
                key={label}
                to={`${to}${hash}`}
                className={`${base} ${idleCls}`}
                aria-label={label}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </Link>
            );
          }
          return (
            <NavLink
              key={label}
              to={to}
              end={end}
              className={({ isActive }) => `${base} ${isActive ? activeCls : idleCls}`}
              aria-label={label}
            >
              <Icon className="w-5 h-5" />
              <span>{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>,
    document.body,
  );
}
