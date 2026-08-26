import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { fetchCourses } from '../api/coursesApi';
import { fetchSubscriptions, payInstallment } from '../api/subscriptionsApi';
import { fetchMyProgress } from '../api/progressApi';
import { uploadFile } from '../api/request';
import { getStoredUser } from '../utils/auth';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { IconPlay, IconCheck, IconLock, IconClock, IconUpload } from '../components/Icons';

function statusOf(sub) {
  if (!sub) return { key: 'none', label: 'Not subscribed' };
  const payments = Array.isArray(sub.payments) ? sub.payments : [];
  const paidCount = payments.filter((p) => p.paid).length;
  if (sub.active) return { key: 'active', label: sub.paymentPlan === 'half' ? 'Fully Paid — Full Access' : 'Active — Full Access' };
  if (sub.paymentPlan === 'half' && paidCount >= 2) return { key: 'pending', label: 'Final Payment Under Review' };
  if (sub.paymentPlan === 'half') return { key: 'installment', label: `Installment ${paidCount}/2 Paid — Partial Access` };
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
      <div className="absolute inset-0 flex items-center justify-center text-sm font-bold text-[#2F327D]">{clamped}%</div>
    </div>
  );
}

function CourseCard({ course, subscription, progressPercent, onPay }) {
  const navigate = useNavigate();
  const status = statusOf(subscription);
  const parts = course.parts || 4;
  const visible = !subscription
    ? 0
    : subscription.active
      ? parts
      : subscription.paymentPlan === 'half'
        ? Math.ceil(parts / 2)
        : 0;
  const payments = Array.isArray(subscription?.payments) ? subscription.payments : [];
  const unpaidRemains = subscription && !subscription.active && payments.some((p) => !p.paid);

  return (
    <div className="group relative rounded-2xl overflow-hidden bg-gradient-to-br from-white/5 to-white/[0.02] border border-[#2F327D]/10 hover:border-cyan-400/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(6,182,212,0.15)] backdrop-blur-md flex flex-col">
      <div className="relative h-40 overflow-hidden">
        {course.cover ? (
          <img src={course.cover} alt={course.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-cyan-600 via-blue-700 to-indigo-800 flex items-center justify-center">
            <IconPlay className="text-[#2F327D]/40 text-4xl group-hover:scale-110 transition-transform duration-300" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#05060f] via-transparent to-transparent" />
        <span
          className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md border ${
            status.key === 'active'
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
              : status.key === 'installment'
                ? 'bg-purple-500/20 text-purple-300 border-purple-400/30'
                : 'bg-yellow-500/20 text-yellow-300 border-yellow-400/30'
          }`}
        >
          {status.label}
        </span>
      </div>
      <div className="p-5 flex flex-col gap-3 flex-1">
        <h3 className="text-lg font-bold text-[#2F327D] line-clamp-1">{course.title}</h3>
        <p className="text-sm text-[#696984]/90 line-clamp-2">{course.description}</p>
        <div className="flex items-center gap-4 mt-auto pt-2">
          <ProgressRing percent={progressPercent} />
          <div className="text-sm space-y-1.5">
            <div className="flex items-center gap-2 text-[#696984]">
              <IconLock className="text-[#00CBB8] text-xs" /> Visible: <span className="text-[#2F327D] font-medium">{visible}/{parts}</span> modules
            </div>
            <div className="flex items-center gap-2 text-[#696984]">
              <IconCheck className="text-emerald-400 text-xs" /> Lessons done: <span className="text-[#2F327D] font-medium">{progressPercent}%</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2 mt-3">
          <button
            onClick={() => navigate(`/course-access/${course.id}`)}
            disabled={visible === 0}
            className={`flex-1 py-2.5 rounded-xl font-semibold text-sm transition-all duration-300 ${
              visible === 0
                ? 'bg-[#f6f8fc] text-gray-500 cursor-not-allowed border border-[#2F327D]/10'
                : 'btn-neon transform hover:scale-[1.03]'
            }`}
          >
            {visible === 0 ? 'Awaiting Approval' : 'Continue Learning'}
          </button>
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
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 fade-in-up">
      <div className="glass-morphism rounded-3xl p-8 max-w-md w-full border border-purple-400/30 shadow-[0_0_60px_rgba(147,51,234,0.2)]">
        <h3 className="text-2xl font-bold gradient-text mb-2">Final Installment</h3>
        <p className="text-[#696984]/90 text-sm mb-6">
          Unlock the remaining half of <span className="text-[#2F327D] font-medium">{course?.title}</span>.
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
            <label className="h-32 flex flex-col items-center justify-center cursor-pointer text-[#696984]/90 hover:text-purple-300">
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
          <button onClick={onClose} className="px-5 py-3 rounded-xl bg-[#eef1f7] hover:bg-white/20 transition-colors font-semibold">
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
  const [progress, setProgress] = useState({});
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
        const map = {};
        (Array.isArray(progData) ? progData : []).forEach((row) => {
          map[row.courseId] = map[row.courseId] || [];
          map[row.courseId].push(row.lessonId);
        });
        setProgress(map);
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
      const map = {};
      (Array.isArray(progData) ? progData : []).forEach((row) => {
        map[row.courseId] = map[row.courseId] || [];
        map[row.courseId].push(row.lessonId);
      });
      setProgress(map);
    } finally {
      setLoading(false);
    }
  };

  const entries = subscriptions
    .map((sub) => ({ sub, course: courses.find((c) => String(c.id) === String(sub.courseId)) }))
    .filter((e) => e.course);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#030417] via-[#061032] to-[#081225] text-[#2F327D]">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-10">
        <div className="mb-8 fade-in-up">
          <h1 className="text-3xl sm:text-4xl font-extrabold gradient-text font-Lexend">My Courses</h1>
          <p className="text-[#696984]/90 mt-2">Everything you are enrolled in, with live completion tracking.</p>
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
            <p className="text-lg text-[#696984]">You have no subscribed courses yet.</p>
            <Link to="/Course" className="btn-neon inline-block mt-6 px-6 py-3 rounded-full font-semibold transform hover:scale-105 transition-transform">
              Browse Courses
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {entries.map(({ sub, course }, i) => {
              const lessonsDone = (progress[course.id] || []).length;
              const totalLessons = course.parts || 4;
              const percent = Math.min(100, Math.round((lessonsDone / totalLessons) * 100));
              return (
                <div key={sub.id} className="fade-in-up" style={{ animationDelay: `${i * 0.08}s` }}>
                  <CourseCard course={course} subscription={sub} progressPercent={percent} onPay={setPayTarget} />
                </div>
              );
            })}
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
