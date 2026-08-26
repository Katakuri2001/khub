import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getStoredUser } from '../utils/auth';
import { getSetting } from '../api/settingsApi';
import { listNotifications } from '../api/notificationsApi';
import { IconChevronDown, IconMenu, IconX, IconUser, IconBell } from './Icons';
import CourseDropdown from './CourseDropdown';

const LOGO = '/assets/Group%20111-DBo5oW6Z.png';

const linkClass =
  'font-medium text-base xl:text-[18px] select-none font-Poppins font-semibold text-white/90 hover:text-white transition-colors duration-150 cNavTag relative';

export default function Navbar() {
  const [weekly_plansEnabled, setWeeklyPlansEnabled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState(() => getStoredUser());
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);
  const { user: ctxUser } = useAuth();

  useEffect(() => {
    setUser(getStoredUser());
  }, [ctxUser?.email]);

  useEffect(() => {
    let alive = true;
    if (!getStoredUser()) return;
    listNotifications()
      .then((notes) => {
        if (!alive) return;
        const me = String(getStoredUser()?.email || '').toLowerCase();
        const unread = (Array.isArray(notes) ? notes : []).filter(
          (n) => n.type === 'meeting_reply' && String(n.toEmail || '').toLowerCase() === me && !n.handled,
        ).length;
        setUnreadCount(unread);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ctxUser?.email]);

  useEffect(() => {
    getSetting('membership_plans')
      .then((plans) => {
        if (Array.isArray(plans) && plans.length > 0) setWeeklyPlansEnabled(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    function handleClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKey(e) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const role = String(user?.role || '').toLowerCase();
  const accountPath = user
    ? role === 'admin' || role === 'subadmin'
      ? '/admin'
      : role === 'teacher'
        ? '/teacher'
        : '/user-dashboard'
    : '/LoginForm';

  return (
    <nav className="w-full h-[72px] lg:h-[90px] flex px-4 sm:px-6 lg:px-[30px] justify-between items-center relative bg-[#252641] shadow-md z-40">
      <Link to="/" className="flex items-center gap-3 group" aria-label="K-Hub home">
        <img
          src={LOGO}
          alt="Khub Logo"
          className="w-[46px] h-[46px] lg:w-[56px] lg:h-[56px] object-contain rounded-full transition-transform duration-200 group-hover:scale-105"
        />
        <span className="hidden sm:block font-Lexend font-semibold text-white tracking-wide">K-Hub</span>
      </Link>

      <div className="w-auto h-auto relative cursor-pointer hidden lg:block">
        <div className="flex justify-evenly gap-x-6 xl:gap-x-10 items-center py-3">
          <Link to="/" className={linkClass}>Home</Link>
          <div className="flex gap-x-[2px] items-center relative" ref={dropdownRef}>
            <Link to="/Course" className={linkClass}>Course</Link>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (user) setDropdownOpen((v) => !v);
              }}
              aria-label="Toggle course menu"
              aria-expanded={dropdownOpen}
              className="ml-0.5 text-white/80 hover:text-white"
            >
              <IconChevronDown className={`text-2xl transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>
            {dropdownOpen && user && <CourseDropdown onClose={() => setDropdownOpen(false)} />}
          </div>
          <Link to="/Blog" className={linkClass}>Blog</Link>
          {weekly_plansEnabled && (
            <Link to="/Membership" className={linkClass}>Membership</Link>
          )}
        </div>
      </div>

      <div className="hidden lg:block">
        <Link
          to={accountPath}
          className="relative inline-flex p-1.5 rounded-full border border-white/15 text-white/85 hover:text-white hover:border-[#00CBB8] transition-colors"
          title={unreadCount > 0 ? `${unreadCount} new meeting reply` : user ? 'Account' : 'Sign In'}
        >
          <IconUser className="text-2xl" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-gradient-to-r from-pink-500 to-red-500 border-2 border-[#252641] flex items-center justify-center">
              <IconBell className="w-2 h-2 text-white" />
            </span>
          )}
        </Link>
      </div>

      <div className="lg:hidden flex items-center gap-2">
        <Link
          to={accountPath}
          aria-label={user ? 'Account' : 'Sign In'}
          className="p-1.5 rounded-full border border-white/15 text-white/85"
        >
          <IconUser className="text-xl" />
        </Link>
        <button
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
          className="p-2 rounded-lg border border-white/15 text-white transition-colors hover:border-[#00CBB8]"
        >
          {mobileOpen ? <IconX className="text-[22px]" /> : <IconMenu className="text-[22px]" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-x-0 top-[72px] lg:top-[90px] bottom-0 z-50 bg-[#252641]/98 backdrop-blur-sm flex flex-col items-center justify-start pt-12 gap-7 fade-in-up lg:hidden">
          <button
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="absolute top-5 right-5 p-2 rounded-lg border border-white/15 text-white"
          >
            <IconX className="text-[22px]" />
          </button>
          {[['/', 'Home'], ['/Course', 'Course'], ['/Blog', 'Blog']].map(([to, label]) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className="text-2xl font-Poppins font-semibold text-white hover:text-[#00CBB8] transition-colors"
            >
              {label}
            </Link>
          ))}
          {weekly_plansEnabled && (
            <Link to="/Membership" onClick={() => setMobileOpen(false)} className="text-2xl font-Poppins font-semibold text-white hover:text-[#00CBB8] transition-colors">
              Membership
            </Link>
          )}
          <Link
            to={accountPath}
            onClick={() => setMobileOpen(false)}
            className="khub-pill-dark w-[180px] h-[52px] text-lg font-Lexend mt-4"
          >
            {user ? 'Account' : 'Sign In'}
          </Link>
        </div>
      )}
    </nav>
  );
}

export { Navbar };
