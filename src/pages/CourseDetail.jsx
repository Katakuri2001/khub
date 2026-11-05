import { useEffect, useState, lazy, Suspense } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { fetchCourses, fetchCourse, fetchCourseVideos } from '../api/coursesApi';
import { resolveMediaUrl } from '../api/request';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Reviews from '../components/Reviews';
import {
  IconUser,
  IconGrid,
  IconAward,
  IconInfinity,
  IconPlay,
  IconCheck,
  IconCart,
} from '../components/Icons';

const R2VideoPlayer = lazy(() => import('../components/R2VideoPlayer'));

export default function CourseDetail() {
  const [showPlayer, setShowPlayer] = useState(false);
  const [videoUrl, setVideoUrl] = useState(null);
  const [uploadId, setUploadId] = useState(null);
  const [course, setCourse] = useState(null);
  const [courses, setCourses] = useState([]);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [coverFailed, setCoverFailed] = useState(false);

  const navigate = useNavigate();
  const enrolling = false;
  const { id } = useParams();
  const location = useLocation();

  const courseId = id || new URLSearchParams(location.search).get('id');

  const playUrl = (url) => {
    setUploadId(null);
    setVideoUrl(url);
    setShowPlayer(true);
  };
  const playUpload = (upload) => {
    setVideoUrl(null);
    setUploadId(upload);
    setShowPlayer(true);
  };
  const closePlayer = () => {
    setShowPlayer(false);
    setVideoUrl(null);
    setUploadId(null);
    setLoading(false);
  };

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await fetchCourses();
        if (!cancelled) setCourses(data || []);
      } catch (err) {
        console.error('Failed to load courses', err);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      if (cancelled) return;
      fetchCourses()
        .then((data) => {
          if (!cancelled) setCourses(data || []);
        })
        .catch((err) => {
          if (!cancelled) console.error('Failed to refresh courses after create', err);
        });
    };
    window.addEventListener('khub:courseCreated', refresh);
    return () => {
      cancelled = true;
      window.removeEventListener('khub:courseCreated', refresh);
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!courseId) {
      setError('Course not found.');
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError('');
    setCourse(null);
    setCoverFailed(false);
    const selectedId = isNaN(Number(courseId)) ? courseId : Number(courseId);
    async function load() {
      try {
        const data = await fetchCourse(selectedId);
        if (!active) return;
        if (!data) {
          setError('This course could not be found.');
          return;
        }
        setCourse(data);
        let videoList = Array.isArray(data.videos) ? data.videos : [];
        if (videoList.length === 0) {
          try {
            const fallbackVideos = await fetchCourseVideos(selectedId);
            videoList = Array.isArray(fallbackVideos) ? fallbackVideos : [];
          } catch {
            videoList = [];
          }
        }
        if (active) setVideos(videoList);
      } catch (requestError) {
        if (active) setError(requestError.message || 'Could not load this course. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [courseId]);

  const goToCheckout = () => {
    if (course) navigate('/checkout', { state: { course } });
  };

  const discount = () => {
    if (!course) return 0;
    const { price, original_price } = course;
    return !original_price || original_price <= price ? 0 : Math.round(((original_price - price) / original_price) * 100);
  };
  const coverUrl = course?.cover || course?.thumbnail;

  useEffect(() => {
    if (!course) return undefined;
    const previousTitle = document.title;
    document.title = `${course.title} | K-Hub Courses`;
    return () => {
      document.title = previousTitle;
    };
  }, [course]);

  return (
    <div className="min-h-screen bg-animated">
      <Navbar />
      {loading ? (
        <main role="status" className="container mx-auto flex min-h-[55vh] items-center justify-center px-4 text-slate-300">
          Loading course...
        </main>
      ) : error ? (
        <main className="container mx-auto flex min-h-[55vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
          <h1 className="font-Lexend text-3xl font-bold text-white">Course unavailable</h1>
          <p role="alert" className="mt-3 text-slate-300">{error}</p>
          <button onClick={() => navigate('/Course')} className="btn-neon mt-6 rounded-full px-6 py-3 font-semibold">
            Browse courses
          </button>
        </main>
      ) : (
      <>
      <header className="relative isolate min-h-[360px] sm:min-h-[440px] lg:min-h-[500px] overflow-hidden bg-gradient-to-br from-[#101a3d] via-[#123c5c] to-[#06202b]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_20%,rgba(0,203,184,0.28),transparent_45%),radial-gradient(ellipse_at_80%_80%,rgba(91,114,238,0.3),transparent_50%)]" aria-hidden="true" />
        {coverUrl && !coverFailed && (
          <img
            src={resolveMediaUrl(coverUrl)}
            alt=""
            aria-hidden="true"
            onError={() => setCoverFailed(true)}
            className="absolute inset-0 -z-10 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#030417]/95 via-[#061032]/65 to-[#061032]/20" aria-hidden="true" />
        <div className="relative z-10 flex min-h-[360px] items-center justify-center px-4 py-16 sm:min-h-[440px] lg:min-h-[500px]">
          <div className="mx-auto max-w-5xl text-center">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-[#7ef2d6]">K-Hub Course</p>
            <h1 className="mx-auto max-w-4xl break-words text-3xl font-bold leading-tight text-white font-Lexend drop-shadow-lg sm:text-4xl lg:text-6xl">
              {course.title}
            </h1>
            <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-white/90 font-Poppins sm:text-xl">
              {course.description || 'Explore the course curriculum and available lessons.'}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
              <div className="flex items-center gap-2">
                <IconUser className="text-[#00CBB8]" />
                <span className="text-base sm:text-lg">
                  {course.instructor_name || course.author_username || 'K-Hub Instructor'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <IconGrid className="text-[#00CBB8]" />
                <span className="text-base sm:text-lg">{course.parts || 1} Modules</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-sm)] rounded-2xl p-4 sm:p-6 lg:p-8">
              <h2 className="text-2xl sm:text-3xl font-bold mb-6 font-Lexend"><span className="text-white">Course </span><span className="text-[#00CBB8]">Overview</span></h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="bg-white/[0.05] rounded-xl p-6 border border-white/10">
                  <div className="flex items-center space-x-3 mb-4">
                    <IconAward className="w-5 h-5 text-[#00CBB8]" />
                    <h3 className="text-xl font-semibold text-white">Learning outcomes</h3>
                  </div>
                  <p className="text-slate-300">Review the course description and curriculum to understand what you will learn.</p>
                </div>
                <div className="bg-white/[0.05] rounded-xl p-6 border border-white/10">
                  <div className="flex items-center space-x-3 mb-4">
                    <IconInfinity className="w-5 h-5 text-[#00CBB8]" />
                    <h3 className="text-xl font-semibold text-white">Getting access</h3>
                  </div>
                  <p className="text-slate-300">Course access is available after your payment submission is reviewed.</p>
                </div>
              </div>
              <div className="text-slate-300 leading-relaxed font-Poppins">
                <p>
                  {course?.description ||
                    'Detailed course description will be available here. This comprehensive course covers all essential topics and provides hands-on experience.'}
                </p>
              </div>
            </div>

            {videos && videos.length > 0 && (
              <div className="bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-sm)] rounded-2xl p-4 sm:p-6 lg:p-8">
                <h3 className="text-2xl font-bold mb-6"><span className="text-white">Course </span><span className="text-[#00CBB8]">Content</span></h3>
                <div className="space-y-4">
                  {videos.map((video, index) => (
                    <div
                      key={index}
                      className="bg-white/[0.05] rounded-xl p-4 border border-white/10 hover:border-[#00CBB8]/50 transition-all duration-300 cursor-pointer"
                      onClick={() => playUrl(video.videoUrl || video.video_url || video.url)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 bg-[#00CBB8]/15 rounded-lg flex items-center justify-center">
                            <IconPlay className="text-[#00CBB8]" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-white">{video.title || `Video ${index + 1}`}</h4>
                            <p className="text-slate-300 text-sm">Click to play</p>
                          </div>
                        </div>
                        <div className="text-[#00CBB8]">
                          <IconPlay />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-sm)] rounded-2xl p-4 sm:p-6 lg:p-8">
              <div className="flex flex-wrap gap-3 justify-between items-center mb-6">
                <h3 className="text-2xl font-bold"><span className="text-white">Recommended </span><span className="text-[#00CBB8]">Courses</span></h3>
                <button onClick={() => navigate('/Course')} className="text-[#00CBB8] hover:text-white transition-colors font-medium">See All</button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {courses && courses.length > 0 ? (
                  courses
                    .slice(0, 4)
                    .map((rec) => (
                      <div
                        key={rec.id}
                        className="bg-white/[0.06] rounded-xl overflow-hidden border border-white/10 shadow-[var(--khub-shadow-sm)] hover:border-[#00CBB8]/50 transition-all duration-300"
                      >
                        <div className="h-40 bg-gradient-to-br from-[#5B72EE] to-[#29B9E7]" />
                        <div className="p-4">
                          <h4 className="font-semibold mb-2 text-white">{rec.title || 'Course Title'}</h4>
                          <p className="text-slate-300 text-sm mb-3 line-clamp-2">
                            {rec.description || 'Course description'}
                          </p>
                          <div className="flex items-center justify-between">
                            <span className="text-[#00CBB8] font-bold">${rec.price || '0'}</span>
                            <button
                              onClick={() => navigate(`/course/${rec.id}`)}
                              className="px-3 py-1 btn-neon rounded-full transition-colors text-sm"
                            >
                              View
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                ) : (
                  <div className="col-span-2 text-center text-slate-300">No recommended courses available</div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-md)] rounded-2xl p-4 sm:p-6 lg:sticky lg:top-24">
              <div className="aspect-video bg-gradient-to-br from-[#5B72EE] to-[#29B9E7] rounded-xl mb-6 overflow-hidden">
                {resolveMediaUrl(course?.cover || course?.thumbnail) ? (
                  <img src={resolveMediaUrl(course.cover || course.thumbnail)} alt={course.title} onError={(e) => { e.currentTarget.style.display = 'none'; }} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <IconPlay className="w-7 h-7 text-white/80" />
                  </div>
                )}
              </div>
              <div className="space-y-4">
                <div>
                  <h3 className="text-2xl font-bold text-white">${course?.price || '0'}</h3>
                  {course?.original_price && course.original_price > course.price && (
                    <div className="flex items-center space-x-2">
                      <span className="text-slate-300 line-through">${course.original_price}</span>
                      <span className="bg-red-50 text-red-600 px-2 py-1 rounded-lg text-sm font-semibold">
                        {discount()}% OFF
                      </span>
                    </div>
                  )}
                </div>
                <div className="space-y-3">
                  <div className="flex items-center space-x-3">
                    <IconCheck className="text-emerald-500" />
                    <span className="text-slate-300">Access after payment review</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <IconCheck className="text-emerald-500" />
                    <span className="text-slate-300">Course lessons and materials</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <IconCheck className="text-emerald-500" />
                    <span className="text-slate-300">{course?.parts || 1} Modules</span>
                  </div>
                </div>
                <button
                  onClick={goToCheckout}
                  disabled={enrolling}
                  className="btn-neon w-full py-3 font-semibold rounded-full disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center space-x-2"
                >
                  {enrolling ? (
                    <>
                      <svg
                        className="animate-spin h-5 w-5"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <IconCart />
                      <span>Buy Now</span>
                    </>
                  )}
                </button>
                <p className="text-center text-slate-300 text-sm">30-day money-back guarantee</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showPlayer && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-400 mx-auto mb-4" />
              <p className="text-white">Loading player...</p>
            </div>
          }
        >
          <R2VideoPlayer uploadKey={videoUrl} uploadId={uploadId} onClose={closePlayer} />
        </Suspense>
      )}

      <Reviews courseId={course?.id || courseId} />
      </>
      )}
      <Footer />
    </div>
  );
}