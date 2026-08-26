import { useEffect, useState } from 'react';
import { fetchPopularCourses } from '../api/reviewsApi';
import { resolveMediaUrl } from '../api/request';
import { IconStar, IconTrendingUp } from './Icons';

export default function PopularCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPopularCourses();
  }, []);

  const loadPopularCourses = async () => {
    try {
      setLoading(true);
      const data = await fetchPopularCourses();
      setCourses(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      console.error('Failed to load popular courses:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <section className="container mx-auto px-6 lg:px-12 mt-16 mb-12">
        <div className="text-center py-12">
          <div className="w-12 h-12 border-4 border-[#00CBB8]/20 border-t-[#00CBB8] rounded-full animate-spin mx-auto"></div>
          <p className="text-slate-300 mt-4 font-Poppins">Loading popular courses...</p>
        </div>
      </section>
    );
  }

  if (courses.length === 0) {
    return null;
  }

  return (
    <section className="container mx-auto px-6 lg:px-12 mt-16 mb-12">
      <div className="text-center mb-12">
        <div className="flex items-center justify-center gap-3 mb-4">
          <IconTrendingUp className="text-3xl text-[#00CBB8]" />
          <h2 className="font-Poppins text-[28px] lg:text-[34px] font-bold">
            <span className="text-white">Popular</span> <span className="text-[#00CBB8]">Courses</span>
          </h2>
        </div>
        <p className="text-slate-300 text-lg font-Poppins">Top-rated courses by our community</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {courses.map((course, index) => (
          <div
            key={course.id}
            className="relative p-6 rounded-2xl bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-sm)] hover:border-[#00CBB8]/50 hover:shadow-[var(--khub-shadow-lg)] hover-lift transition-all group overflow-hidden"
          >
            {/* Ranking Badge */}
            <div className="absolute top-4 left-4 z-10 w-8 h-8 rounded-full bg-gradient-to-br from-[#5B72EE] to-[#29B9E7] flex items-center justify-center text-white font-bold text-sm shadow-md">
              {index + 1}
            </div>

            <div className="relative z-10 pt-6">
              {resolveMediaUrl(course.cover) && (
                <img
                  src={resolveMediaUrl(course.cover)}
                  alt={course.title}
                  loading="lazy"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  className="w-full h-40 object-cover rounded-xl mb-4"
                />
              )}

              <h3 className="text-xl font-bold text-white mb-2 font-Poppins">{course.title}</h3>
              <p className="text-sm text-slate-300 line-clamp-2 mb-4 font-Poppins">{course.description}</p>

              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-1 text-amber-500">
                  <IconStar className="text-sm" />
                  <span className="font-semibold">
                    {course.averageRating ? course.averageRating.toFixed(1) : 'N/A'}
                  </span>
                  <span className="text-slate-400 text-sm">
                    ({course.reviewCount || 0} reviews)
                  </span>
                </div>
                {!!course.price && (
                  <span className="text-white font-bold">${course.price}</span>
                )}
              </div>

              <div className="flex items-center gap-2 text-sm text-slate-300 flex-wrap">
                {course.level && (
                  <span className="px-2.5 py-1 bg-white/[0.05] border border-white/10 rounded-full">
                    {course.level}
                  </span>
                )}
                {course.instructorName && (
                  <span>by {course.instructorName}</span>
                )}
              </div>
            </div>

            {/* Hover Effect */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#00CBB8]/8 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
          </div>
        ))}
      </div>
    </section>
  );
}
