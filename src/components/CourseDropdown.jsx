import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getStoredUser } from '../utils/auth';
import { fetchCourses } from '../api/coursesApi';
import { fetchSubscriptions } from '../api/subscriptionsApi';

export default function CourseDropdown({ onClose }) {
  const navigate = useNavigate();
  const [dbUser] = useState(() => getStoredUser());
  const [subs, setSubs] = useState([]);
  const [courses, setCourses] = useState([]);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [courseList, subList] = await Promise.all([
          fetchCourses().catch(() => []),
          fetchSubscriptions().catch(() => []),
        ]);
        if (!alive) return;
        setCourses(courseList || []);
        const mine = (subList || []).filter((s) => !dbUser || s.userEmail === dbUser.email);
        setSubs(mine);
      } catch (e) {
        console.warn('CourseDropdown: failed to load', e);
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, [dbUser]);

  useEffect(() => {
    let alive = true;
    const refresh = () => {
      if (!alive) return;
      (async () => {
        try {
          const [courseList, subList] = await Promise.all([
            fetchCourses().catch(() => []),
            fetchSubscriptions().catch(() => []),
          ]);
          if (!alive) return;
          setCourses(courseList || []);
          const mine = (subList || []).filter((s) => !dbUser || s.userEmail === dbUser.email);
          setSubs(mine);
        } catch (e) {
          console.warn('CourseDropdown refresh failed', e);
        }
      })();
    };
    window.addEventListener('khub:courseCreated', refresh);
    return () => {
      alive = false;
      window.removeEventListener('khub:courseCreated', refresh);
    };
  }, [dbUser]);

  const subscribed = courses.filter((c) => subs.some((s) => String(s.courseId) === String(c.id)));
  const recommended = courses.filter((c) => !subscribed.some((s) => s.id === c.id)).slice(0, 3);

  if (!dbUser) return null;

  return (
    <div className="absolute left-0 top-full mt-3 w-[min(720px,calc(100vw-40px))] z-50">
      <div className="bg-[#0b1020]/95 backdrop-blur-xl border border-white/15 rounded-2xl p-4 shadow-[0_18px_50px_rgba(0,0,0,0.5)]">
        <div className="flex flex-col sm:flex-row justify-between items-start">
          <div className="flex-1 min-w-0">
            <div className="flex gap-4 items-center mb-2">
              <Link to="/Course" className="font-Poppins font-semibold text-white hover:text-[#00CBB8] transition-colors">
                Course
              </Link>
              <button
                onClick={() => {
                  navigate('/course-access');
                  onClose?.();
                }}
                className="text-sm font-Poppins text-slate-300 hover:text-[#00CBB8] transition-colors"
              >
                My Courses
              </button>
            </div>
            <div className="text-xs uppercase tracking-wider text-slate-400 mb-3">Subscribed courses</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {subscribed.length === 0 && (
                <div className="text-slate-400 col-span-full text-sm">No subscriptions yet.</div>
              )}
              {subscribed.map((course) => (
                <div
                  key={course.id}
                  className="p-2 bg-white/[0.06] border border-white/10 hover:bg-white/[0.12] hover:border-[#00CBB8]/40 rounded-xl flex gap-2 items-center cursor-pointer transition-colors"
                  onClick={() => {
                    navigate('/course-access', { state: { course, confirmed: true } });
                    onClose?.();
                  }}
                >
                  {course.cover ? (
                    <img src={course.cover} alt="" className="w-16 h-12 object-cover rounded-lg" />
                  ) : (
                    <div className="w-16 h-12 bg-[#2F327D]/10 rounded-lg" />
                  )}
                  <div className="text-sm font-medium text-white line-clamp-2">{course.title}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="w-full sm:w-1/3 sm:pl-5 mt-4 sm:mt-0 shrink-0">
            <div className="text-xs uppercase tracking-wider text-slate-400 mb-3">Recommended</div>
            <div className="space-y-2">
              {recommended.map((course) => (
                <div
                  key={course.id}
                  className="flex items-center gap-3 p-2 bg-white/[0.06] border border-white/10 hover:bg-white/[0.12] hover:border-[#00CBB8]/40 rounded-xl cursor-pointer transition-colors"
                  onClick={() => {
                    navigate('/Course/AutoCAD');
                    onClose?.();
                  }}
                >
                  {course.cover ? (
                    <img src={course.cover} alt="" className="w-12 h-10 object-cover rounded-lg" />
                  ) : (
                    <div className="w-12 h-10 bg-[#2F327D]/10 rounded-lg" />
                  )}
                  <div className="text-sm font-medium text-white line-clamp-2">{course.title}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}