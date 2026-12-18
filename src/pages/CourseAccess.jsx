import { useEffect, useMemo, useState, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { fetchCourse, fetchCourseVideos } from '../api/coursesApi';
import { fetchMyProgress, markLessonComplete, updateProgressPosition } from '../api/progressApi';
import { createNotification } from '../api/notificationsApi';
import { getStoredUser } from '../utils/auth';
import { getNextLesson, getRequestedLesson } from '../utils/learnerProgress';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { IconPlay, IconLock, IconCheck, IconArrowLeft, IconCalendar, IconBook } from '../components/Icons';
import BookmarkToggle from '../components/learner/BookmarkToggle';
import LessonNotes from '../components/learner/LessonNotes';

function toEmbedUrl(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

function LessonPlayer({ lesson, onClose, positionSeconds = 0, onPositionChange }) {
  const embed = toEmbedUrl(lesson.videoUrl);
  const isVideoFile = /\.(mp4|webm|ogg|mov)(\?|$)/i.test(lesson.videoUrl || '');
  const videoRef = useRef(null);
  const positionRef = useRef(positionSeconds);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideoFile) return;

    // Resume at saved position
    if (positionSeconds > 0) {
      video.currentTime = positionSeconds;
    }

    const throttledUpdate = throttle((time) => {
      positionRef.current = time;
      if (onPositionChange) onPositionChange(lesson.id, Math.round(time), video.duration ? Math.round(video.duration) : 0);
    }, 5000);

    const handleTimeUpdate = () => throttledUpdate(video.currentTime);
    const handlePause = () => throttledUpdate(video.currentTime);
    const handleSeeking = () => throttledUpdate(video.currentTime);

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('pause', handlePause);
    video.addEventListener('seeking', handleSeeking);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('seeking', handleSeeking);
    };
  }, [lesson.id, positionSeconds, isVideoFile, onPositionChange]);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 fade-in-up m-sheet-backdrop" onClick={onClose}>
      <div className="w-full max-w-4xl m-sheet-on-mobile" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-white">{lesson.title}</h3>
          <button onClick={onClose} className="w-10 h-10 rounded-full bg-white/10 border border-white/25 text-white hover:bg-white/20 transition-colors backdrop-blur-sm">
            ✕
          </button>
        </div>
        <div className="rounded-2xl overflow-hidden border border-[#00CBB8]/30 shadow-[0_0_60px_rgba(0,203,184,0.2)] bg-black">
          {embed ? (
            <iframe src={embed} title={lesson.title} className="w-full aspect-video" allowFullScreen allow="autoplay; encrypted-media" />
          ) : isVideoFile ? (
            <video ref={videoRef} controls autoPlay className="w-full aspect-video bg-black">
              <source src={lesson.videoUrl} />
            </video>
          ) : (
            <div className="p-8 text-center space-y-4">
              <p className="text-white/80">This lesson links to an external resource.</p>
              <a href={lesson.videoUrl} target="_blank" rel="noreferrer" className="btn-neon inline-block px-6 py-3 rounded-full font-semibold">
                Open Resource
              </a>
            </div>
          )}
        </div>
        {lesson.pdfUrl && (
          <a href={lesson.pdfUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-[#00CBB8] hover:text-[#5eead4] transition-colors">
            📄 Download lesson PDF
          </a>
        )}
      </div>
    </div>
  );
}

function throttle(fn, limit) {
  let inThrottle;
  return (...args) => {
    if (!inThrottle) {
      fn.apply(null, args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

export default function CourseAccess({ courseId: courseIdProp, embedded = false, onBack }) {
  const params = useParams();
  const id = courseIdProp || params.id;
  const [searchParams] = useSearchParams();
  const requestedLessonId = searchParams.get('lessonId');
  const resumeRequested = searchParams.get('resume') === '1';
  const user = getStoredUser();
  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [completed, setCompleted] = useState(new Set());
  const [lessonPositions, setLessonPositions] = useState({});
  const [activeLesson, setActiveLesson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [meetingSent, setMeetingSent] = useState(false);
  const [sendingMeeting, setSendingMeeting] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [lessonNote, setLessonNote] = useState('');

  const API_BASE = import.meta.env?.VITE_API_URL || 'https://khub-api.kaungsethmue2001.workers.dev';
  const authHeaders = () => {
    const token = localStorage.getItem('khub_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  useEffect(() => {
    if (!activeLesson) return;
    // Load bookmark status
    fetch(`${API_BASE}/api/bookmarks`, {
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      credentials: 'include',
    })
      .then((r) => r.json())
      .then((list) => {
        const isBookmarked = Array.isArray(list) && list.some((b) => String(b.lessonId) === String(activeLesson.id));
        setBookmarked(isBookmarked);
      })
      .catch(() => {});

    // Load lesson notes
    fetch(`${API_BASE}/api/notes/${activeLesson.id}`, {
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      credentials: 'include',
    })
      .then((r) => r.json())
      .then((data) => {
        setLessonNote(data?.content || '');
      })
      .catch(() => setLessonNote(''));
  }, [activeLesson]);

  const handleBookmarkToggle = async (checked, lessonId) => {
    const method = checked ? 'POST' : 'DELETE';
    const url = checked
      ? `${API_BASE}/api/bookmarks`
      : `${API_BASE}/api/bookmarks/${lessonId}`;
    const body = checked ? JSON.stringify({ lessonId }) : undefined;
    await fetch(url, {
      method,
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      credentials: 'include',
      ...(body ? { body } : {}),
    });
    setBookmarked(checked);
  };

  const handleNoteSave = async (lessonId, content) => {
    await fetch(`${API_BASE}/api/notes/${lessonId}`, {
      method: 'PUT',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ content }),
    });
  };

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        const courseData = await fetchCourse(id).catch(() => null);
        if (!alive) return;
        setCourse(courseData);
        const lessonData = await fetchCourseVideos(id).catch(() => []);
        if (!alive) return;
        setLessons(Array.isArray(lessonData) ? lessonData : []);
        const prog = await fetchMyProgress(id).catch(() => []);
        if (!alive) return;
        const completedIds = new Set((Array.isArray(prog) ? prog : []).map((r) => String(r.lessonId)));
        const positions = {};
        (Array.isArray(prog) ? prog : []).forEach((r) => {
          if (r.positionSeconds && r.positionSeconds > 0) {
            positions[String(r.lessonId)] = r.positionSeconds;
          }
        });
        setCompleted(completedIds);
        setLessonPositions(positions);
        if (requestedLessonId) {
          setActiveLesson(getRequestedLesson(lessonData, requestedLessonId));
        } else if (resumeRequested) {
          setActiveLesson(getNextLesson(lessonData, completedIds));
        }
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, [id, requestedLessonId, resumeRequested]);

  const unlockedCount = useMemo(() => lessons.filter((l) => !l.locked).length, [lessons]);
  const percent = lessons.length ? Math.round((completed.size / lessons.length) * 100) : 0;

  const openLesson = (lesson) => {
    if (lesson.locked) return;
    setActiveLesson(lesson);
  };

  const completeLesson = async (lesson) => {
    try {
      await markLessonComplete(lesson.id);
      setCompleted((prev) => new Set([...prev, String(lesson.id)]));
    } catch (err) {
      console.error('Failed to mark complete', err);
    }
  };

  const requestMeeting = async () => {
    if (!user) return;
    setSendingMeeting(true);
    try {
      await createNotification({
        type: 'meeting',
        to: course?.author && course.author.includes('@') ? course.author : '',
        message: `Private meeting request for "${course?.title}" from ${user.username || user.email}`,
      });
      setMeetingSent(true);
      setTimeout(() => setMeetingSent(false), 4000);
    } catch (err) {
      console.error('Failed to send meeting request', err);
    } finally {
      setSendingMeeting(false);
    }
  };

  if (!id) {
    return (
      <div className={embedded ? "" : "min-h-screen bg-animated flex flex-col"}>
        {!embedded && <Navbar />}
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12">
          <h1 className="text-2xl font-bold text-white mb-3 font-Lexend">No course selected</h1>
          <p className="text-slate-300 mb-8 font-Poppins">Pick a course from My Courses to open the learning view.</p>
          {embedded ? (
            <button type="button" onClick={onBack} className="btn-neon px-6 py-3 rounded-full font-semibold">Back to My Courses</button>
          ) : (
            <Link to="/my-courses" className="btn-neon px-6 py-3 rounded-full font-semibold transform hover:scale-105 transition-transform">Go to My Courses</Link>
          )}
        </div>
        {!embedded && <Footer />}
      </div>
    );
  }

  if (loading) {
    return (
      <div className={embedded ? "py-16 flex items-center justify-center" : "min-h-screen bg-animated flex items-center justify-center"}>
        {!embedded && <Navbar />}
        <div className="w-12 h-12 border-4 border-[#00CBB8]/20 border-t-[#00CBB8] rounded-full animate-spin mt-4" />
      </div>
    );
  }

  return (
    <div className={embedded ? "" : "min-h-screen bg-animated"}>
      {!embedded && <Navbar />}
      <div className={embedded ? "" : "max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-10"}>
        {embedded ? (
          <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-slate-300 hover:text-[#00CBB8] transition-colors mb-6 group font-Poppins">
            <IconArrowLeft className="group-hover:-translate-x-1 transition-transform" /> Back to My Courses
          </button>
        ) : (
          <Link to="/my-courses" className="inline-flex items-center gap-2 text-slate-300 hover:text-[#00CBB8] transition-colors mb-6 group font-Poppins">
            <IconArrowLeft className="group-hover:-translate-x-1 transition-transform" /> Back to My Courses
          </Link>
        )}

        <div className="bg-white/[0.06] rounded-3xl p-6 sm:p-8 mb-8 relative overflow-hidden fade-in-up border border-white/10 shadow-[var(--khub-shadow-md)]">
          <div className="absolute -top-20 -right-20 w-64 h-64 bg-[#00CBB8]/10 blur-[80px] rounded-full pointer-events-none" />
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div className="flex items-center gap-5">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-[#5B72EE] to-[#29B9E7] hidden sm:block">
                <IconBook className="text-white w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-Lexend">{course?.title}</h1>
                <p className="text-slate-300 mt-1 line-clamp-1">{course?.description}</p>
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold gradient-text">{percent}%</div>
                <div className="text-xs text-slate-300 uppercase tracking-wider font-Poppins">Completed</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-white">{unlockedCount}<span className="text-slate-500 text-lg">/{lessons.length}</span></div>
                <div className="text-xs text-slate-300 uppercase tracking-wider font-Poppins">Unlocked</div>
              </div>
              <button
                onClick={requestMeeting}
                disabled={sendingMeeting}
                className={`px-5 py-3 rounded-full font-semibold text-sm flex items-center gap-2 transform hover:scale-105 transition-all ${
                  meetingSent
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-200'
                    : 'btn-neon'
                }`}
              >
                <IconCalendar /> {meetingSent ? 'Request Sent!' : sendingMeeting ? 'Sending...' : 'Request 1-on-1'}
              </button>
            </div>
          </div>
          <div className="mt-6 h-2 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] transition-all duration-700" style={{ width: `${percent}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          <aside className="lg:col-span-2 space-y-3 order-2 lg:order-1">
            <h2 className="text-lg font-bold text-white mb-2 font-Lexend">Lessons</h2>
            {lessons.length === 0 && (
              <div className="p-6 rounded-2xl border border-dashed border-white/20 bg-white/[0.03] text-center text-slate-300">
                No lessons published yet.
              </div>
            )}
            {lessons.map((lesson, index) => {
              const done = completed.has(String(lesson.id));
              return (
                <button
                  key={lesson.id}
                  onClick={() => openLesson(lesson)}
                  className={`w-full text-left p-4 rounded-2xl border flex items-center gap-4 transition-all duration-300 group ${
                    lesson.locked
                      ? 'border-white/10 bg-white/[0.03] cursor-not-allowed opacity-75'
                      : 'border-white/15 bg-white/[0.06] hover:border-[#00CBB8]/60 hover:bg-[#00CBB8]/5 hover:translate-x-1 shadow-[var(--khub-shadow-sm)]'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center text-sm font-bold ${
                      done
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : lesson.locked
                          ? 'bg-white/10 text-slate-500'
                          : 'bg-gradient-to-br from-[#5B72EE] to-[#29B9E7] text-white'
                    }`}
                  >
                    {done ? <IconCheck className="text-base" /> : lesson.locked ? <IconLock className="text-sm" /> : index + 1}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className={`block font-medium truncate ${lesson.locked ? 'text-slate-500' : 'text-white'}`}>{lesson.title}</span>
                    <span className="block text-xs mt-0.5">
                      {lesson.locked ? (
                        <span className="text-amber-400/90">Locked — subscribe to unlock</span>
                      ) : lesson.isFree ? (
                        <span className="text-emerald-400">Free Preview</span>
                      ) : (
                        <span className="text-[#49BBBD]">{done ? 'Completed' : 'Click to watch'}</span>
                      )}
                    </span>
                  </span>
                  {!lesson.locked && <IconPlay className="text-[#00CBB8] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />}
                </button>
              );
            })}
          </aside>

          <main className="lg:col-span-3 order-1 lg:order-2">
            {activeLesson ? (
              <div className="space-y-4 fade-in-up">
                <div className="rounded-3xl overflow-hidden border border-white/15 shadow-[var(--khub-shadow-lg)] bg-black">
                  {(() => {
                    const embed = toEmbedUrl(activeLesson.videoUrl);
                    const isVideoFile = /\.(mp4|webm|ogg|mov)(\?|$)/i.test(activeLesson.videoUrl || '');
                    if (embed) {
                      return <iframe src={embed} title={activeLesson.title} className="w-full aspect-video" allowFullScreen />;
                    }
                    if (isVideoFile) {
                      return (
                        <video controls className="w-full aspect-video bg-black">
                          <source src={activeLesson.videoUrl} />
                        </video>
                      );
                    }
                    return (
                      <div className="aspect-video flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#252641] to-[#2f327d]">
                        <IconPlay className="w-8 h-8 text-[#00CBB8]" />
                        <p className="text-white/80">External resource</p>
                        <a href={activeLesson.videoUrl} target="_blank" rel="noreferrer" className="btn-neon px-6 py-2.5 rounded-full font-semibold text-sm">
                          Open Resource
                        </a>
                      </div>
                    );
                  })()}
                </div>
                <div className="bg-white/[0.06] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/10 shadow-[var(--khub-shadow-sm)]">
                  <div>
                    <h3 className="font-bold text-white text-lg">{activeLesson.title}</h3>
                    <p className="text-slate-300 text-sm mt-1">{activeLesson.description || 'No description for this lesson.'}</p>
                  </div>
                  <div className="flex gap-3 flex-shrink-0">
                    {activeLesson.pdfUrl && (
                      <a href={activeLesson.pdfUrl} target="_blank" rel="noreferrer" className="px-4 py-2.5 rounded-full border border-[#49BBBD] text-[#49BBBD] hover:bg-[#49BBBD] hover:text-white transition-colors text-sm font-medium">
                        📄 PDF
                      </a>
                    )}
                    <button
                      onClick={() => completeLesson(activeLesson)}
                      disabled={completed.has(String(activeLesson.id))}
                      className={`px-5 py-2.5 rounded-full text-sm font-bold transition-all transform hover:scale-105 font-Poppins ${
                        completed.has(String(activeLesson.id))
                          ? 'bg-emerald-500/15 text-emerald-400 cursor-default'
                          : 'btn-neon'
                      }`}
                    >
                      {completed.has(String(activeLesson.id)) ? '✓ Completed' : 'Mark Complete'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[320px] rounded-3xl border border-dashed border-[#2F327D]/20 bg-white/70 flex flex-col items-center justify-center text-center p-10 fade-in-up">
                <div className="p-5 rounded-full bg-[#00CBB8]/12 mb-5 float-animation">
                  <IconPlay className="w-8 h-8 text-[#00CBB8]" />
                </div>
                <h3 className="text-xl font-bold text-white font-Lexend">Select a lesson to start learning</h3>
                <p className="text-slate-300 mt-2 max-w-sm font-Poppins">
                  Your progress is tracked automatically. Locked lessons unlock after your subscription is verified.
                </p>
              </div>
            )}
          </main>
        </div>
      </div>

      {activeLesson && (
        <div className="flex flex-col gap-4">
          <div className="flex justify-between items-start">
            <h2 className="text-xl font-bold text-white">{activeLesson.title}</h2>
            <BookmarkToggle
              lessonId={activeLesson.id}
              isBookmarked={bookmarked}
              onToggle={handleBookmarkToggle}
            />
          </div>
          <LessonNotes lessonId={activeLesson.id} note={lessonNote} onUpdate={handleNoteSave} />
          <LessonPlayer
            lesson={activeLesson}
            onClose={() => setActiveLesson(null)}
            positionSeconds={lessonPositions[String(activeLesson.id)] || 0}
            onPositionChange={(lessonId, position, duration) => {
              setLessonPositions((prev) => ({ ...prev, [lessonId]: position }));
              updateProgressPosition(lessonId, position, duration).catch(() => {});
            }}
          />
        </div>
      )}
      {!embedded && <Footer />}
    </div>
  );
}
