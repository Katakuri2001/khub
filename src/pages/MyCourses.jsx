import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { fetchCourses } from '../api/coursesApi';
import { fetchSubscriptions, payInstallment } from '../api/subscriptionsApi';
import { fetchMyProgress } from '../api/progressApi';
import { uploadFile } from '../api/request';
import { getStoredUser } from '../utils/auth';
import { getRecentCompletions, getResumeCourse, getVisibleParts } from '../utils/learnerProgress';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { IconPlay, IconCheck, IconLock, IconClock, IconUpload } from '../components/Icons';

function statusOf(sub) {
  if (!sub) return { key: 'none', label: 'Not subscribed' };
  const payments = Array.isArray(sub.payments) ? sub.payments : [];
  const pending = payments.some((payment) => payment.status === 'pending');
  const rejected = payments.findLast
    ? payments.findLast((payment) => payment.status === 'rejected')
    : [...payments].reverse().find((payment) => payment.status === 'rejected');
  const approvedCount = payments.filter((payment) =>
    payment.paid && (payment.status === 'approved' || (!payment.status && sub.active)),
  ).length;
  if (rejected) return { key: 'rejected', label: 'Payment proof rejected — resubmit required', note: rejected.reviewNote || '' };
  if (pending) {
    return {
      key: 'pending',
      label: sub.active && sub.paymentPlan === 'half'
        ? 'Final installment under review — partial access'
        : 'Payment under review',
    };
  }
  if (sub.paymentPlan === 'half' && approvedCount >= 2) return { key: 'active', label: 'Fully Paid — Full Access' };
  if (sub.active && sub.paymentPlan !== 'half') return { key: 'active', label: 'Active — Full Access' };
  if (sub.paymentPlan === 'half' && (approvedCount >= 1 || (sub.active && payments.length === 0))) {
    return { key: 'installment', label: 'First installment approved — partial access' };
  }
  return { key: 'pending', label: 'Payment Under Review' };
}

function ProgressRing({ percent }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="relative w-16 h-16 flex-shrink-0">
      <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90">
        <path d="M18 2.5 a15.5 15.5 0 1 1 0 31 a15.5 15.5 0 1 1 0-31" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
        <path
          d="M18 2.5 a15.5 15.5 0 1 1 0 31 a15.5 15.5 0 1 1 0-31"
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${clamped} 100`}
          style={{ transition: 'stroke-dasharray 0.8s ease' }}
        />
        <defs>
          <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#29B9E7" />
            <stop offset="100%" stopColor="#5B72EE" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white">{clamped}%</div>
    </div>
  );
}

function CourseCard({ course, subscription, progressPercent, onPay }) {
  const navigate = useNavigate();
  const status = statusOf(subscription);
  const parts = course.parts || 4;
  const payments = Array.isArray(subscription?.payments) ? subscription.payments : [];
  const visible = getVisibleParts(subscription, parts);
  const unpaidRemains = status.key === 'installment' && payments.some((payment) => !payment.paid);
  const rejected = status.key === 'rejected';

  return (
    <div className="group relative rounded-2xl overflow-hidden bg-gradient-to-br from-white/5 to-white/[0.02] border border-white/10 hover:border-cyan-400/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(6,182,212,0.15)] backdrop-blur-md flex flex-col">
      <div className="relative h-40 overflow-hidden">
        {course.cover ? (
          <img src={course.cover} alt={course.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-cyan-600 via-blue-700 to-indigo-800 flex items-center justify-center">
            <IconPlay className="text-white/40 text-4xl group-hover:scale-110 transition-transform duration-300" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#05060f] via-transparent to-transparent" />
        <span
          className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md border ${
            status.key === 'active'
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
              : status.key === 'installment'
                ? 'bg-purple-500/20 text-purple-300 border-purple-400/30'
                : status.key === 'rejected'
                  ? 'bg-red-500/20 text-red-200 border-red-400/30'
                  : 'bg-yellow-500/20 text-yellow-300 border-yellow-400/30'
          }`}
        >
          {status.label}
        </span>
      </div>
      <div className="p-5 flex flex-col gap-3 flex-1">
        <h3 className="text-lg font-bold text-white line-clamp-1">{course.title}</h3>
        <p className="text-sm text-slate-400 line-clamp-2">{course.description}</p>
        {status.note && <p className="rounded-lg border border-red-400/20 bg-red-500/10 p-3 text-xs text-red-100">Review note: {status.note}</p>}
        <div className="flex items-center gap-4 mt-auto pt-2">
          <ProgressRing percent={progressPercent} />
          <div className="text-sm space-y-1.5">
            <div className="flex items-center gap-2 text-slate-300">
              <IconLock className="text-[#00CBB8] text-xs" /> Visible: <span className="text-white font-medium">{visible}/{parts}</span> modules
            </div>
            <div className="flex items-center gap-2 text-slate-300">
              <IconCheck className="text-emerald-400 text-xs" /> Lessons done: <span className="text-white font-medium">{progressPercent}%</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2 mt-3">
          <button
            onClick={() => navigate(`/course-access/${course.id}`)}
            disabled={visible === 0}
            className={`flex-1 py-2.5 rounded-xl font-semibold text-sm transition-all duration-300 ${
              visible === 0
                ? 'bg-white/[0.05] text-gray-500 cursor-not-allowed border border-white/10'
                : 'btn-neon transform hover:scale-[1.03]'
            }`}
          >
            {visible === 0 ? 'Awaiting Approval' : progressPercent > 0 ? 'Continue Learning' : 'Start Learning'}
          </button>
          {rejected && (
            <button
              onClick={() => navigate(`/checkout?id=${encodeURIComponent(course.id)}`)}
              className="flex-1 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2.5 text-sm font-semibold text-red-100 hover:bg-red-500/20"
            >
              Resubmit proof
            </button>
          )}
          {unpaidRemains && (
            <button
              onClick={() => onPay(subscription)}
              className="px-4 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-purple-500 to-indigo-600 text-white transform hover:scale-[1.03] transition-all shadow-[0_0_15px_rgba(147,51,234,0.3)]"
            >
              Pay Final
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function PayModal({ subscription, course, onClose, onPaid }) {
  const [screenshot, setScreenshot] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const result = await uploadFile(file);
      if (result?.url) setScreenshot(result.url);
    } catch {
      setError('Upload failed, please retry.');
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!screenshot) return setError('Attach your payment screenshot first.');
    setSubmitting(true);
    try {
      await payInstallment(subscription.id, screenshot);
      onPaid();
    } catch (err) {
      setError(err?.message || 'Payment submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 fade-in-up m-sheet-backdrop">
      <div className="glass-morphism rounded-3xl p-8 max-w-md w-full border border-purple-400/30 shadow-[0_0_60px_rgba(147,51,234,0.2)] m-sheet-on-mobile">
        <h3 className="text-2xl font-bold gradient-text mb-2">Final Installment</h3>
        <p className="text-slate-400 text-sm mb-6">
          Unlock the remaining half of <span className="text-white font-medium">{course?.title}</span>.
        </p>
        {error && <div className="mb-4 p-3 bg-red-500/15 border border-red-500/40 text-red-300 rounded-xl text-sm">{error}</div>}
        <div className="border-2 border-dashed border-purple-500/30 rounded-2xl bg-purple-950/10 hover:border-purple-400/50 transition-all mb-6">
          {uploading ? (
            <div className="h-32 flex items-center justify-center text-purple-300 animate-pulse">Uploading...</div>
          ) : screenshot ? (
            <div className="h-32 flex flex-col items-center justify-center text-emerald-400">
              <IconCheck className="text-3xl mb-1" />
              <span>Screenshot attached</span>
              <button onClick={() => setScreenshot('')} className="mt-1 text-xs text-red-400 hover:underline">Remove</button>
            </div>
          ) : (
            <label className="h-32 flex flex-col items-center justify-center cursor-pointer text-slate-400 hover:text-purple-300">
              <IconUpload className="text-2xl mb-2" />
              <span className="text-sm">Upload payment proof</span>
              <input type="file" className="hidden" accept="image/*" onChange={handleFile} />
            </label>
          )}
        </div>
        <div className="flex gap-3">
          <button
            onClick={submit}
            disabled={submitting || uploading}
            className="flex-1 py-3 rounded-xl font-bold bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:scale-[1.02] transition-transform disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : 'Submit Payment'}
          </button>
          <button onClick={onClose} className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 transition-colors font-semibold">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MyCourses() {
  const location = useLocation();
  const [courses, setCourses] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [progressRows, setProgressRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payTarget, setPayTarget] = useState(null);
  const [user] = useState(() => getStoredUser());
  const justSubscribed = Boolean(location?.state?.justSubscribed);

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        const [courseData, subData, progData] = await Promise.all([
          fetchCourses().catch(() => []),
          fetchSubscriptions().catch(() => []),
          fetchMyProgress().catch(() => []),
        ]);
        if (!alive) return;
        setCourses(Array.isArray(courseData) ? courseData : []);
        setSubscriptions(Array.isArray(subData) ? subData : []);
        setProgressRows(Array.isArray(progData) ? progData : []);
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, [user]);

  const reload = async () => {
    setLoading(true);
    try {
      const [courseData, subData, progData] = await Promise.all([
        fetchCourses().catch(() => []),
        fetchSubscriptions().catch(() => []),
        fetchMyProgress().catch(() => []),
      ]);
      setCourses(Array.isArray(courseData) ? courseData : []);
      setSubscriptions(Array.isArray(subData) ? subData : []);
      setProgressRows(Array.isArray(progData) ? progData : []);
    } finally {
      setLoading(false);
    }
  };

  const entries = useMemo(() => subscriptions
    .map((sub) => ({ sub, course: courses.find((c) => String(c.id) === String(sub.courseId)) }))
    .filter((e) => e.course), [courses, subscriptions]);
  const progress = useMemo(() => progressRows.reduce((byCourse, row) => {
    const courseId = String(row.courseId);
    byCourse[courseId] = byCourse[courseId] || [];
    byCourse[courseId].push(row.lessonId);
    return byCourse;
  }, {}), [progressRows]);
  const resumeEntry = getResumeCourse(entries, progressRows);
  const recentCompletions = getRecentCompletions(
    progressRows.filter((row) => entries.some((entry) => String(entry.course.id) === String(row.courseId))),
  );
  const resumeHasProgress = resumeEntry
    ? progressRows.some((row) => String(row.courseId) === String(resumeEntry.course.id))
    : false;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#030417] via-[#061032] to-[#081225] text-white">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-10">
        <div className="mb-8 fade-in-up">
          <h1 className="text-3xl sm:text-4xl font-extrabold gradient-text font-Lexend">My Courses</h1>
          <p className="text-slate-400 mt-2">Everything you are enrolled in, with live completion tracking.</p>
        </div>

        {justSubscribed && (
          <div className="mb-6 p-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-200 flex items-center gap-3 fade-in-up">
            <IconCheck className="text-xl" />
            Payment submitted! Your access unlocks as soon as an admin verifies your payment.
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-12 h-12 border-4 border-[#00CBB8]/30 border-t-cyan-400 rounded-full animate-spin" />
          </div>
        ) : entries.length === 0 ? (
          <div className="py-20 text-center glass-morphism rounded-3xl fade-in-up">
            <IconClock className="text-4xl mx-auto mb-4 text-gray-600" />
            <p className="text-lg text-slate-300">You have no subscribed courses yet.</p>
            <Link to="/Course" className="btn-neon inline-block mt-6 px-6 py-3 rounded-full font-semibold transform hover:scale-105 transition-transform">
              Browse Courses
            </Link>
          </div>
        ) : (
          <div className="space-y-10">
            {resumeEntry && (
              <section
                aria-labelledby="continue-learning-heading"
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 rounded-3xl border border-[#00CBB8]/25 bg-gradient-to-r from-[#00CBB8]/10 via-[#5B72EE]/10 to-transparent p-6 sm:p-8 shadow-[var(--khub-shadow-md)]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold uppercase tracking-wider text-[#5eead4]">
                    {resumeHasProgress ? 'Pick up where you left off' : 'Ready when you are'}
                  </p>
                  <h2 id="continue-learning-heading" className="mt-2 text-2xl font-bold text-white font-Lexend">
                    {resumeHasProgress ? 'Continue learning' : 'Start your first lesson'}
                  </h2>
                  <p className="mt-2 text-slate-300">{resumeEntry.course.title}</p>
                </div>
                <Link
                  to={`/course-access/${resumeEntry.course.id}?resume=1`}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#00CBB8] px-6 py-3 font-semibold text-slate-950 transition-colors hover:bg-[#5eead4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5eead4]"
                >
                  <IconPlay aria-hidden="true" />
                  {resumeHasProgress ? 'Continue course' : 'Start learning'}
                </Link>
              </section>
            )}

            {recentCompletions.length > 0 && (
              <section aria-labelledby="recent-completions-heading">
                <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 id="recent-completions-heading" className="text-xl font-bold text-white font-Lexend">
                      Recently completed
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">Revisit a lesson you have finished.</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {recentCompletions.map((row) => (
                    <Link
                      key={`${row.courseId}-${row.lessonId}`}
                      to={`/course-access/${row.courseId}?lessonId=${encodeURIComponent(row.lessonId)}`}
                      aria-label={`Review ${row.lessonTitle} in ${row.courseTitle}`}
                      className="group min-h-28 rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors hover:border-[#00CBB8]/40 hover:bg-[#00CBB8]/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5eead4]"
                    >
                      <p className="truncate text-xs font-medium uppercase tracking-wide text-[#5eead4]">{row.courseTitle}</p>
                      <h3 className="mt-2 line-clamp-2 font-semibold text-white group-hover:text-[#5eead4]">{row.lessonTitle}</h3>
                      <p className="mt-3 text-xs text-slate-400">
                        Completed {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(row.completedAt))}
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section aria-label="Enrolled courses" className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {entries.map(({ sub, course }, i) => {
                const lessonsDone = (progress[String(course.id)] || []).length;
                const totalLessons = Number(course.lessonCount || course.lesson_count) || course.parts || 4;
                const percent = Math.min(100, Math.round((lessonsDone / totalLessons) * 100));
                return (
                  <div key={sub.id} className="fade-in-up" style={{ animationDelay: `${i * 0.08}s` }}>
                    <CourseCard course={course} subscription={sub} progressPercent={percent} onPay={setPayTarget} />
                  </div>
                );
              })}
            </section>
          </div>
        )}
      </div>

      {payTarget && (
        <PayModal
          subscription={payTarget}
          course={entries.find((e) => e.sub.id === payTarget.id)?.course}
          onClose={() => setPayTarget(null)}
          onPaid={() => {
            setPayTarget(null);
            reload();
          }}
        />
      )}
      <Footer />
    </div>
  );
}
