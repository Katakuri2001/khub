import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchBundles } from '../api/bundlesApi';
import { fetchCourses } from '../api/coursesApi';
import { resolveMediaUrl } from '../api/request';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import BackButton from '../components/common/BackButton';

export default function Bundle() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [bundle, setBundle] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        const [bundles, allCourses] = await Promise.all([
          fetchBundles().catch(() => []),
          fetchCourses().catch(() => []),
        ]);
        const list = Array.isArray(bundles) ? bundles : bundles.results || [];
        const found = list.find((b) => String(b.id) === String(id));
        const courseList = Array.isArray(allCourses) ? allCourses : allCourses.results || [];
        if (!found) {
          setError('Bundle not found');
        } else {
          const ids = Array.isArray(found.course_ids) ? found.course_ids.map(String) : [];
          setBundle(found);
          setCourses(courseList.filter((c) => ids.includes(String(c.id))));
        }
      } catch (err) {
        setError('Failed to load bundle');
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, [id]);

  return (
    <div className="min-h-screen bg-animated">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <BackButton />
        <div className="mt-4">
          {loading ? (
            <div className="py-16 text-center text-slate-400">Loading bundle…</div>
          ) : error ? (
            <div className="py-16 text-center text-red-400">{error}</div>
          ) : (
            <div>
              <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                <div>
                  <h1 className="text-3xl font-bold font-Lexend text-white">{bundle.title}</h1>
                  <p className="text-slate-400 mt-1">
                    {Array.isArray(bundle.course_ids) ? bundle.course_ids.length : 0} courses included
                  </p>
                </div>
                {bundle.discount_percent ? (
                  <span className="px-4 py-2 rounded-full bg-[#00CBB8]/15 border border-[#00CBB8]/40 text-[#00CBB8] font-semibold">
                    {bundle.discount_percent}% off
                  </span>
                ) : null}
              </div>

              {bundle.description && (
                <p className="text-slate-300 mb-8 max-w-3xl">{bundle.description}</p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {courses.length === 0 ? (
                  <div className="col-span-full text-center text-slate-400 py-10">
                    No courses linked to this bundle yet.
                  </div>
                ) : (
                  courses.map((course) => (
                    <button
                      key={course.id}
                      onClick={() => navigate(`/course/${course.id}`)}
                      className="text-left bg-white/[0.05] border border-white/10 rounded-2xl overflow-hidden hover:border-[#00CBB8]/50 transition"
                    >
                      <div className="h-40 bg-gradient-to-br from-[#5B72EE] to-[#29B9E7]">
                        {resolveMediaUrl(course.cover || course.thumbnail) ? (
                          <img
                            src={resolveMediaUrl(course.cover || course.thumbnail)}
                            alt={course.title}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="p-4">
                        <h4 className="font-semibold text-white truncate">{course.title}</h4>
                        <p className="text-sm text-slate-400 mt-1">
                          ${course.price || '0'}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}
