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

  const navigate = useNavigate();
  const [enrolling] = useState(false);
  const [, setLoading] = useState(false);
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
    if (courseId) loadCourse(isNaN(Number(courseId)) ? courseId : Number(courseId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  async function loadCourse(selectedId = 1) {
    setLoading(true);
    try {
      const data = await fetchCourse(selectedId);
      if (data) setCourse(data);
      let videoList = Array.isArray(data?.videos) ? data.videos : [];
      if (videoList.length === 0) {
        try {
          const fallbackVideos = await fetchCourseVideos(selectedId);
          videoList = Array.isArray(fallbackVideos) ? fallbackVideos : [];
        } catch {
          videoList = [];
        }
      }
      setVideos(videoList);
      const direct = data?.videoKey || data?.video_key || data?.video || data?.cover;
      const upload = data?.uploadId || data?.upload_id || data?.videoUploadId || data?.video_upload_id;
      if (videoList.length > 0) {
        playUrl(videoList[0].videoUrl || videoList[0].video_url || videoList[0].url);
        return;
      }
      if (direct) {
        playUrl(direct);
        return;
      }
      if (upload) {
        playUpload(upload);
        return;
      }
      if (data?.cover) {
        playUrl(data.cover);
        return;
      }
    } catch (err) {
      console.error('Failed to fetch course', err);
    } finally {
      setLoading(false);
    }
  }

  const goToCheckout = () => {
    if (course) navigate('/checkout', { state: { course } });
  };

  const discount = () => {
    if (!course) return 0;
    const { price, original_price } = course;
    return !original_price || original_price <= price ? 0 : Math.round(((original_price - price) / original_price) * 100);
  };

  return (
    <div className="min-h-screen bg-animated">
      <Navbar />
      <div className="relative min-h-[320px] sm:min-h-[420px] lg:h-[500px] overflow-hidden">
        <div className="absolute inset-0 bg-[#252641]/55" />
        {course?.cover || course?.thumbnail ? (
          <img
            src={resolveMediaUrl(course.cover || course.thumbnail)}
            alt={course.title}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-cyan-600 to-blue-600" />
        )}
        <div className="relative z-10 h-full flex items-center justify-center">
          <div className="text-center px-4">
            <h1 className="text-3xl sm:text-4xl lg:text-6xl font-bold mb-4 text-white font-Lexend drop-shadow-lg">
              {course?.title || 'Course Title'}
            </h1>
            <p className="text-base sm:text-xl text-white/90 mb-6 sm:mb-8 font-Poppins max-w-3xl mx-auto">
              {course?.description || 'Course description'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <div className="flex items-center space-x-2">
                <IconUser className="text-[#00CBB8]" />
                <span className="text-base sm:text-lg">
                  {course?.instructor_name || course?.author_username || 'Instructor'}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <IconGrid className="text-[#00CBB8]" />
                <span className="text-base sm:text-lg">{course?.parts || 1} Modules</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-sm)] rounded-2xl p-4 sm:p-6 lg:p-8">
              <h2 className="text-2xl sm:text-3xl font-bold mb-6 font-Lexend"><span className="text-white">Course </span><span className="text-[#00CBB8]">Overview</span></h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="bg-white/[0.05] rounded-xl p-6 border border-white/10">
                  <div className="flex items-center space-x-3 mb-4">
                    <IconAward className="w-5 h-5 text-[#00CBB8]" />
                    <h3 className="text-xl font-semibold text-white">Certificate</h3>
                  </div>
                  <p className="text-slate-300">Receive a certificate upon completion</p>
                </div>
                <div className="bg-white/[0.05] rounded-xl p-6 border border-white/10">
                  <div className="flex items-center space-x-3 mb-4">
                    <IconInfinity className="w-5 h-5 text-[#00CBB8]" />
                    <h3 className="text-xl font-semibold text-white">Lifetime Access</h3>
                  </div>
                  <p className="text-slate-300">Access course content forever</p>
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
                    <span className="text-slate-300">Full lifetime access</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <IconCheck className="text-emerald-500" />
                    <span className="text-slate-300">Certificate of completion</span>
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
      <Footer />
    </div>
  );
}