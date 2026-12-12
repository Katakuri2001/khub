import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import BackButton from './common/BackButton';
import { useAuth } from '../hooks/useAuth';
import { getSetting } from '../api/settingsApi';
import { listNotifications } from '../api/notificationsApi';
import { IconChevronDown, IconMenu, IconX, IconUser, IconBell } from './Icons';
import CourseDropdown from './CourseDropdown';
import MobileTabBar from './nav/MobileTabBar';

const LOGO = '/assets/Group%20111-DBo5oW6Z.png';

const desktopLink = ({ isActive }) =>
  `relative font-Poppins font-medium text-[15px] xl:text-base px-1 py-1 transition-colors duration-150 cNavTag ${
    isActive ? 'text-[#49BBBD]' : 'text-slate-200 hover:text-white'
  }`;

export default function Navbar() {
  const [weekly_plansEnabled, setWeeklyPlansEnabled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);
  const { user } = useAuth();
  const location = useLocation();
  const hideBack = location.pathname === '/' || location.pathname === '/LoginForm';

  useEffect(() => {
    let alive = true;
    if (!user) return;
    listNotifications()
      .then((notes) => {
        if (!alive) return;
        const me = String(user?.email || '').toLowerCase();
        const unread = (Array.isArray(notes) ? notes : []).filter(
          (n) => n.type === 'meeting_reply' && String(n.toEmail || '').toLowerCase() === me && !n.handled,
        ).length;
        setUnreadCount(unread);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user?.email]);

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
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && setMobileOpen(false);
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  const role = String(user?.role || '').toLowerCase();
  const accountPath = user
    ? role === 'admin' || role === 'subadmin'
      ? '/admin'
      : role === 'teacher'
        ? '/teacher'
        : '/user-dashboard'
    : '/LoginForm';

  const UserButton = ({ size = 'md' }) => (
    <Link
      to={accountPath}
      title={user ? 'My Account' : 'Sign In'}
      aria-label={user ? 'My account' : 'Sign in'}
      className={`relative inline-flex items-center justify-center rounded-full border transition-all duration-200 group ${
        size === 'lg' ? 'w-11 h-11' : 'w-9 h-9 lg:w-10 lg:h-10'
      } ${
        user
          ? 'border-[#00CBB8]/60 bg-gradient-to-br from-[#00CBB8]/25 to-[#5B72EE]/25 text-white hover:border-[#00CBB8]'
          : 'border-white/30 bg-white/5 text-slate-200 hover:border-[#00CBB8]/70 hover:text-[#00CBB8]'
      }`}
    >
      <IconUser className={size === 'lg' ? 'w-5 h-5' : 'w-4 h-4 lg:w-[18px] lg:h-[18px]'} />
      {!user && (
        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#00CBB8] animate-pulse" aria-hidden="true" />
      )}
      {unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-gradient-to-r from-pink-500 to-red-500 border-2 border-[#252641] flex items-center justify-center">
          <span className="text-[8px] font-bold text-white leading-none">{unreadCount}</span>
        </span>
      )}
    </Link>
  );

  return (
    <nav className="sticky top-0 z-40 w-full border-b border-white/10 bg-white/[0.04] backdrop-blur-xl shadow-[0_4px_30px_rgba(0,0,0,0.35)]">
      <div className="max-w-[1400px] mx-auto w-full h-[64px] lg:h-[76px] flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        {!hideBack && <BackButton />}
        <Link to="/" className="flex items-center gap-2.5 shrink-0 group" aria-label="K-Hub home">
          <img
            src={LOGO}
            alt="Khub Logo"
            className="w-10 h-10 lg:w-11 lg:h-11 object-contain rounded-full ring-1 ring-white/15 transition-transform duration-200 group-hover:scale-105"
          />
          <span className="font-Lexend font-bold text-lg text-white tracking-wide">
            K<span className="text-[#00CBB8]">-</span>Hub
          </span>
        </Link>

        {/* Desktop links */}
        <div className="hidden lg:flex items-center gap-7 xl:gap-9">
          <NavLink to="/" end className={desktopLink}>Home</NavLink>
          <div className="relative" ref={dropdownRef}>
            <NavLink to="/Course" className={desktopLink} onMouseEnter={() => user && setDropdownOpen(true)}>
              Course
            </NavLink>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (user) setDropdownOpen((v) => !v);
              }}
              aria-label="Toggle course menu"
              aria-expanded={dropdownOpen}
              className="absolute -right-4 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-[#00CBB8]"
            >
              <IconChevronDown className={`w-4 h-4 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>
            {dropdownOpen && user && (
              <div onMouseLeave={() => setDropdownOpen(false)}>
                <CourseDropdown onClose={() => setDropdownOpen(false)} />
              </div>
            )}
          </div>
          <NavLink to="/Blog" className={desktopLink}>Blog</NavLink>
          {weekly_plansEnabled && (
            <NavLink to="/Membership" className={desktopLink}>Membership</NavLink>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className="hidden xl:inline-block text-xs text-slate-500 font-Poppins">
            {user ? `Hi, ${String(user.username || user.email).split('@')[0].slice(0, 12)}` : ''}
          </span>
          <div className="hidden sm:block"><UserButton /></div>
          <Link
            to="/Course"
            className="hidden md:inline-flex khub-pill-dark px-5 py-2 text-sm font-Poppins"
          >
            Get Started
          </Link>
          <button
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex w-10 h-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white active:scale-95 transition-transform"
          >
            {mobileOpen ? <IconX className="w-5 h-5" /> : <IconMenu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden absolute inset-x-0 top-full border-b border-white/10 bg-[#0d1226]/98 backdrop-blur-xl shadow-2xl fade-in-up">
          <div className="px-5 py-5 flex flex-col gap-1 max-h-[calc(100vh-64px)] overflow-y-auto">
            {[['/', 'Home'], ['/Course', 'Course'], ['/Blog', 'Blog']].map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `px-4 py-3.5 rounded-xl font-Poppins text-base font-medium transition-colors ${
                    isActive ? 'bg-[#00CBB8]/10 text-[#00CBB8]' : 'text-slate-200 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
            {weekly_plansEnabled && (
              <NavLink
                to="/Membership"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `px-4 py-3.5 rounded-xl font-Poppins text-base font-medium transition-colors ${
                    isActive ? 'bg-[#00CBB8]/10 text-[#00CBB8]' : 'text-slate-200 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                Membership
              </NavLink>
            )}

            {/* Authenticated-only quick links */}
            {user && (
              <>
                <div className="mt-3 mb-1 px-4 text-[11px] uppercase tracking-wider text-slate-500 font-Poppins">
                  Your K-Hub
                </div>
                <NavLink
                  to="/my-courses"
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `px-4 py-3.5 rounded-xl font-Poppins text-base font-medium transition-colors ${
                      isActive ? 'bg-[#00CBB8]/10 text-[#00CBB8]' : 'text-slate-200 hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  My Courses
                </NavLink>
                <NavLink
                  to={accountPath}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `px-4 py-3.5 rounded-xl font-Poppins text-base font-medium transition-colors ${
                      isActive ? 'bg-[#00CBB8]/10 text-[#00CBB8]' : 'text-slate-200 hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  {role === 'admin' || role === 'subadmin'
                    ? 'Admin Console'
                    : role === 'teacher'
                      ? 'Teacher Portal'
                      : 'My Dashboard'}
                </NavLink>
                {role === 'user' && (
                  <NavLink
                    to="/TeacherApplicationForm"
                    onClick={() => setMobileOpen(false)}
                    className="px-4 py-3.5 rounded-xl font-Poppins text-base font-medium text-slate-200 hover:bg-white/5 hover:text-white transition-colors"
                  >
                    Become a Teacher
                  </NavLink>
                )}
              </>
            )}

            {/* Secondary / public */}
            <div className="mt-3 mb-1 px-4 text-[11px] uppercase tracking-wider text-slate-500 font-Poppins">
              More
            </div>
            <NavLink
              to="/support"
              onClick={() => setMobileOpen(false)}
              className="px-4 py-3.5 rounded-xl font-Poppins text-base font-medium text-slate-200 hover:bg-white/5 hover:text-white transition-colors"
            >
              Support
            </NavLink>
            <NavLink
              to="/help"
              onClick={() => setMobileOpen(false)}
              className="px-4 py-3.5 rounded-xl font-Poppins text-base font-medium text-slate-200 hover:bg-white/5 hover:text-white transition-colors"
            >
              Help Center
            </NavLink>

            <div className="mt-4 pt-4 border-t border-white/10 flex items-center gap-3">
              <UserButton size="lg" />
              <Link
                to={accountPath}
                onClick={() => setMobileOpen(false)}
                className="font-Poppins text-sm text-slate-300"
              >
                {user ? 'My Account' : 'Sign In / Register'}
              </Link>
            </div>
            {!user && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Link to="/LoginForm" onClick={() => setMobileOpen(false)} className="khub-pill-outline py-3 text-sm font-Poppins">
                  Sign In
                </Link>
                <Link to="/signup" onClick={() => setMobileOpen(false)} className="khub-pill-dark py-3 text-sm font-Poppins">
                  Create Account
                </Link>
              </div>
            )}
            <Link to="/Course" onClick={() => setMobileOpen(false)} className="khub-pill-dark mt-4 w-full py-3 text-sm font-Poppins">
              Get Started
            </Link>
          </div>
        </div>
      )}
      <MobileTabBar />
    </nav>
  );
}

export { Navbar };
