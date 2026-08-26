import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchCourses } from '../api/coursesApi';
import { resolveMediaUrl } from '../api/request';
import { IconPlay, IconClock, IconUser } from './Icons';

const FALLBACK_IMG = '/assets/Rectangle%2033-B4wsBTWo.png';

const GRADIENTS = [
  'from-[#00CBB8] to-[#29B9E7]',
  'from-[#5B72EE] to-[#29B9E7]',
  'from-[#7C5BEE] to-[#5B72EE]',
  'from-[#29B9E7] to-[#5B72EE]',
];

function CourseSkeleton({ i }) {
  return (
    <div
      className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden animate-pulse"
      style={{ animationDelay: `${i * 120}ms` }}
    >
      <div className="h-36 sm:h-44 bg-white/[0.06]" />
      <div className="p-4 space-y-2.5">
        <div className="h-3.5 w-3/4 rounded bg-white/[0.08]" />
        <div className="h-3 w-full rounded bg-white/[0.05]" />
        <div className="h-3 w-2/3 rounded bg-white/[0.05]" />
      </div>
    </div>
  );
}

/**
 * Live courses straight from the D1 database via the Worker API,
 * rendered as an animated grid (staggered entrance + hover motion).
 */
export default function AnimatedCourses({ limit = 6 }) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchCourses()
      .then((data) => {
        if (!alive) return;
        const list = (Array.isArray(data) ? data : []).slice(0, limit);
        setCourses(list);
      })
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [limit]);

  return (
    <section className="container mx-auto px-4 sm:px-6 lg:px-12 mt-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 fade-in-up">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#00CBB8] font-Poppins">Start Learning</span>
          <h2 className="mt-2 font-Lexend text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
            Courses From Our <span className="gradient-text">Campus</span>
          </h2>
        </div>
        <Link to="/Course" className="khub-pill-outline px-5 py-2.5 text-sm font-Poppins self-start sm:self-auto shrink-0">
          View all courses →
        </Link>
      </div>

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: Math.min(limit, 6) }).map((_, i) => (
            <CourseSkeleton key={i} i={i} />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="text-center rounded-2xl border border-red-500/25 bg-red-500/[0.06] p-8">
          <p className="text-slate-300 font-Poppins">Couldn’t load courses right now.</p>
          <button onClick={() => window.location.reload()} className="khub-pill-outline mt-4 px-5 py-2 text-sm font-Poppins">
            Retry
          </button>
        </div>
      )}

      {!loading && !error && courses.length === 0 && (
        <div className="text-center rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10">
          <p className="text-slate-300 font-Poppins">No courses published yet — check back soon.</p>
        </div>
      )}

      {!loading && !error && courses.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((course, index) => (
            <Link
              key={course.id}
              to={`/course/${course.id}`}
              className="reveal-card group relative rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] backdrop-blur-sm hover:border-[#00CBB8]/50 hover:-translate-y-1.5 transition-all duration-300"
              style={{ animationDelay: `${Math.min(index * 110, 770)}ms` }}
            >
              <div className="relative h-36 sm:h-44 overflow-hidden">
                {resolveMediaUrl(course.cover || course.thumbnail) ? (
                  <img
                    src={resolveMediaUrl(course.cover || course.thumbnail)}
                    alt={course.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.07] transition-transform duration-500"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_IMG;
                    }}
                  />
                ) : (
                  <div className={`w-full h-full bg-gradient-to-br ${GRADIENTS[index % GRADIENTS.length]} flex items-center justify-center`}>
                    <IconPlay className="text-white/80 text-3xl" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-80" />
                {Number(course.price) > 0 ? (
                  <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm text-[#00CBB8] text-xs font-bold">
                    ${Number(course.price).toFixed(0)}
                  </span>
                ) : (
                  <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-emerald-500/90 text-[#06202b] text-xs font-bold">
                    Free
                  </span>
                )}
              </div>
              <div className="p-4">
                <h3 className="font-Poppins font-semibold text-white text-base line-clamp-1 group-hover:text-[#00CBB8] transition-colors">
                  {course.title}
                </h3>
                <p className="mt-1.5 text-slate-400 text-xs leading-relaxed line-clamp-2 font-Poppins">
                  {course.description || 'Explore this course on K-Hub.'}
                </p>
                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <IconUser className="w-3 h-3 shrink-0" />
                    <span className="truncate">{course.instructor?.username || course.author || 'K-Hub'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <IconClock className="w-3 h-3" />
                    {course.parts ? `${course.parts} parts` : 'Self-paced'}
                  </span>
                </div>
              </div>
              <span className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-[#00CBB8]/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
