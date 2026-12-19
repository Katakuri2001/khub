import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { fetchCourses } from '../api/coursesApi';
import { fetchSubscriptions, createSubscription } from '../api/subscriptionsApi';
import { fetchReviews, createReview, updateReview, deleteReview } from '../api/reviewsApi';
import { listNotifications } from '../api/notificationsApi';
import { fetchBundles } from '../api/bundlesApi';
import { resolveMediaUrl } from '../api/request';
import { getStoredUser } from '../utils/auth';
import { useAuth } from '../hooks/useAuth';
import { IconStar, IconEdit, IconTrash, IconBookOpen, IconBell, IconCalendar, IconCheck, IconLock, IconLogout } from '../components/Icons';
import ChangePasswordForm from '../components/common/ChangePasswordForm';
import CourseAccess from './CourseAccess';
import Checkout from './Checkout';
import Support from './Support';
import Help from './Help';

const LOGO = '/assets/Group%20111-DBo5oW6Z.png';

function CourseCard({ course, subscription, onReview, userReview, onLearn }) {
  const progress = subscription?.progress || 0;
  const approved = subscription?.status === 'active' || subscription?.status === 'partial_access' || subscription?.active;
  const pending = subscription?.status === 'payment_pending';
  const access = approved ? (subscription?.status === 'partial_access' ? 'Partial access' : 'Full access') : 'Locked (awaiting approval)';
  const parts = course.parts || course.lessonCount || 1;
  const visible = subscription ? (approved ? parts : 0) : 0;
  const hasReviewed = !!userReview;

  return (
    <div className="p-5 rounded-2xl bg-gradient-to-br from-white/5 to-white/3 border border-white/10 backdrop-blur-md hover:border-[#00CBB8]/50 transition-all group relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#00CBB8]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="relative z-10">
        <div className="flex justify-between items-start mb-3 gap-2">
          <h3 className="text-xl font-bold text-white">{course.title}</h3>
          <StatusBadge subscription={subscription} />
        </div>
        <p className="text-sm text-slate-400 line-clamp-2 mb-4">{course.description}</p>
        
        {course.cover && (
          <img src={course.cover} alt="cover" className="w-full h-32 object-cover rounded-lg mb-4" />
        )}
        
        <div className="space-y-2 mb-4">
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">Access:</span>
            <span className="text-white">{access}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">Progress:</span>
            <span className="text-white">{progress}%</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">Visible:</span>
            <span className="text-white">{visible} / {parts} parts</span>
          </div>
          {course.averageRating && (
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Rating:</span>
              <span className="text-yellow-400 flex items-center gap-1">
                {course.averageRating.toFixed(1)} 
                <IconStar className="text-xs" />
              </span>
            </div>
          )}
        </div>

        {pending ? (
          <p className="text-xs text-yellow-300 mb-3">Pending admin/sub-admin approval. Lessons unlock after approval.</p>
        ) : null}

        <div className="flex gap-2">
          {approved ? (
            <button type="button" onClick={() => onLearn(course.id)} className="flex-1 py-2 text-center bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] text-black font-semibold rounded-lg hover:shadow-[0_0_15px_rgba(0,240,208,0.4)] transition-all">
              Learn
            </button>
          ) : (
            <Link to={`/course/${course.id}`} className="flex-1 py-2 text-center bg-white/10 text-white font-semibold rounded-lg hover:bg-white/15 transition-all">
              View course
            </Link>
          )}
          <button
            onClick={() => onReview(course)}
            className="px-4 py-2 bg-white/10 text-white font-semibold rounded-lg hover:bg-white/15 transition-all"
          >
            {hasReviewed ? 'Edit review' : 'Review'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ReviewModal({ course, userReview, onClose, onSubmit }) {
  const [rating, setRating] = useState(userReview?.rating || 5);
  const [comment, setComment] = useState(userReview?.comment || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!comment.trim()) {
      setError('Please write a comment');
      return;
    }
    
    setLoading(true);
    setError('');
    
    try {
      await onSubmit({
        course_id: course.id,
        rating: Number(rating),
        comment: comment.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to submit review');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-lg)] rounded-2xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-2xl font-bold text-white">
            {userReview ? 'Edit Your Review' : 'Review: ' + course.title}
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>
        
        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-600 text-sm font-medium">
            {error}
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-[#00CBB8] font-semibold mb-3">Rating</label>
            <div className="flex items-center gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setRating(i + 1)}
                  className="p-2 transition-transform duration-200 hover:scale-110"
                >
                  <IconStar className={`text-2xl ${i < rating ? 'text-amber-400' : 'text-gray-300'}`} />
                </button>
              ))}
              <span className="text-slate-300 ml-2">{rating} out of 5</span>
            </div>
          </div>
          
          <div>
            <label className="block text-[#00CBB8] font-semibold mb-3">Your Review</label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your experience with this course..."
              className="w-full px-4 py-3 bg-white/[0.05] border border-white/10 rounded-xl text-white placeholder-gray-400 focus:border-[#00CBB8] focus:outline-none focus:ring-2 focus:ring-[#00CBB8]/20 transition-all duration-300 resize-none h-32"
              required
            />
          </div>
          
          <div className="flex gap-4">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] text-black font-bold rounded-lg hover:shadow-[0_0_15px_rgba(0,240,208,0.4)] transition-all disabled:opacity-50"
            >
              {loading ? 'Submitting...' : (userReview ? 'Update Review' : 'Submit Review')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 bg-white/10 text-white font-semibold rounded-lg hover:bg-white/20 transition-all"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function MyReviews({ reviews, onDelete }) {
  return (
    <div className="space-y-4">
      <h3 className="text-xl font-bold text-white mb-4">My Reviews</h3>
      {reviews.length === 0 ? (
        <div className="p-8 bg-white/[0.05] rounded-xl border border-dashed border-white/10 text-center text-gray-500">
          You haven't reviewed any courses yet.
        </div>
      ) : (
        reviews.map((review) => (
          <div key={review.id} className="p-4 bg-white/[0.05] rounded-xl border border-white/10">
            <div className="flex justify-between items-start mb-3">
              <div>
                <h4 className="font-semibold text-white">{review.courseTitle}</h4>
                <div className="flex items-center gap-1 text-yellow-400 mt-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <IconStar
                      key={i}
                      className={`text-sm ${i < review.rating ? 'text-yellow-400' : 'text-gray-600'}`}
                    />
                  ))}
                </div>
              </div>
              <button
                onClick={() => onDelete(review.id)}
                className="p-2 text-red-400 hover:text-red-300 transition-colors"
                title="Delete review"
              >
                <IconTrash className="text-base" />
              </button>
            </div>
            <p className="text-slate-300 text-sm">{review.comment}</p>
            <div className="text-xs text-gray-500 mt-2">
              {new Date(review.createdAt || review.created_at).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function statusLabel(sub) {
  if (!sub) return { label: 'Not enrolled', tone: 'slate' };
  const status = String(sub.status || '').toLowerCase();
  if (status === 'active') return { label: 'Approved', tone: 'green' };
  if (status === 'partial_access') return { label: 'Approved (Partial)', tone: 'green' };
  if (status === 'payment_rejected') return { label: 'Rejected', tone: 'red' };
  if (status === 'payment_pending') return { label: 'Pending approval', tone: 'yellow' };
  return sub.active ? { label: 'Approved', tone: 'green' } : { label: 'Pending approval', tone: 'yellow' };
}

function StatusBadge({ subscription }) {
  const s = statusLabel(subscription);
  const tone = {
    green: 'bg-green-500/20 text-green-400 border-green-500/30',
    yellow: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
    red: 'bg-red-500/20 text-red-300 border-red-500/30',
    slate: 'bg-white/10 text-slate-300 border-white/10',
  }[s.tone];
  return <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${tone}`}>{s.label}</span>;
}

function BrowseCourses({ courses, bundles, subscriptions, user, onEnrolled, onLearn, onCheckout }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState('');
  const [selected, setSelected] = useState(null);
  const [selectedBundle, setSelectedBundle] = useState(null);

  const byCourse = useMemo(() => {
    const map = new Map();
    for (const sub of subscriptions || []) {
      if (String(sub.userEmail || '').toLowerCase() !== String(user?.email || '').toLowerCase()) continue;
      map.set(String(sub.courseId), sub);
    }
    return map;
  }, [subscriptions, user]);

  const q = query.trim().toLowerCase();
  const filtered = (courses || []).filter((c) => {
    if (!q) return true;
    const hay = `${c.title || ''} ${c.description || ''} ${c.category?.name || c.category_name || ''}`.toLowerCase();
    return hay.includes(q);
  });

  const isFree = (c) => (Number(c.price) || 0) <= 0;
  const free = filtered.filter(isFree);
  const recommended = filtered.filter((c) => c.is_featured || c.isFeatured);
  const others = filtered.filter((c) => !isFree(c));

  const enrollFree = async (course) => {
    if (!user?.email) return;
    setBusyId(course.id);
    setMsg('');
    try {
      await createSubscription({ course_id: course.id, user_email: user.email, payment_plan: 'full' });
      setMsg(`Enrolled in "${course.title}". You can start learning now.`);
      await onEnrolled();
    } catch (e) {
      setMsg(e.message || 'Could not enroll.');
    } finally {
      setBusyId(null);
    }
  };

  const CourseRow = ({ course }) => {
    const sub = byCourse.get(String(course.id));
    const freeCourse = isFree(course);
    const approved = sub && (sub.status === 'active' || sub.status === 'partial_access' || sub.active);
    const pending = sub && (sub.status === 'payment_pending' || (!sub.active && sub.status !== 'payment_rejected'));
    const rejected = sub && sub.status === 'payment_rejected';
    const thumb = resolveMediaUrl(course.thumbnail || course.cover) || course.thumbnail || course.cover;
    return (
      <div className="rounded-3xl bg-white/[0.04] border border-white/10 hover:border-[#00CBB8]/40 hover:bg-white/[0.06] transition-all overflow-hidden flex flex-col">
        <div className="h-44 bg-gradient-to-br from-[#0f2742] to-[#13213a] relative overflow-hidden">
          {thumb ? (
            <img src={thumb} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-slate-500">
              <IconBookOpen className="w-10 h-10" />
            </div>
          )}
          <div className="absolute top-4 left-4 flex gap-2">
            <span className={`px-3 py-1 rounded-full text-xs font-semibold backdrop-blur ${freeCourse ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-black/40 text-white border border-white/15'}`}>
              {freeCourse ? 'Free' : `$${Number(course.price || 0).toLocaleString()}`}
            </span>
          </div>
        </div>

        <div className="p-6 flex flex-col flex-1">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div className="min-w-0">
              <h4 className="text-xl font-semibold text-white leading-snug">{course.title}</h4>
              <p className="text-sm text-slate-400 mt-2 line-clamp-2 leading-relaxed">{course.description || 'No description available for this course yet.'}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mb-5">
            {course.level ? <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10">{course.level}</span> : null}
            {course.lessonCount ? <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10">{course.lessonCount} lessons</span> : null}
            <StatusBadge subscription={sub} />
          </div>

          <div className="mt-auto flex flex-wrap gap-3">
            <button type="button" onClick={() => { setSelectedBundle(null); setSelected(course); }} className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium hover:bg-white/15 transition-colors">
              View details
            </button>
            {approved ? (
              <button type="button" onClick={() => onLearn(course.id)} className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] text-black text-sm font-semibold hover:shadow-[0_0_18px_rgba(0,240,208,0.25)] transition-all">
                Learn now
              </button>
            ) : freeCourse ? (
              <button type="button" disabled={busyId === course.id} onClick={() => enrollFree(course)} className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] text-black text-sm font-semibold disabled:opacity-50 hover:shadow-[0_0_18px_rgba(0,240,208,0.25)] transition-all">
                {busyId === course.id ? 'Enrolling…' : (rejected ? 'Enroll again (free)' : 'Enroll for free')}
              </button>
            ) : pending ? (
              <span className="px-4 py-2.5 rounded-xl bg-yellow-500/10 text-yellow-300 text-sm border border-yellow-500/20">
                Waiting for admin approval
              </span>
            ) : (
              <button type="button" onClick={() => onCheckout(course)} className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] text-black text-sm font-semibold hover:shadow-[0_0_18px_rgba(0,240,208,0.25)] transition-all">
                {rejected ? 'Resubmit payment' : 'Subscribe / Pay'}
              </button>
            )}
          </div>

          {pending ? <p className="text-sm text-slate-400 mt-4 leading-relaxed">Payment submitted. An admin or sub-admin needs to approve it before lessons unlock.</p> : null}
          {rejected ? <p className="text-sm text-red-300 mt-4 leading-relaxed">Payment was rejected. Open details or resubmit your payment proof.</p> : null}
        </div>
      </div>
    );
  };

  const Section = ({ title, subtitle, items, empty }) => (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-white/10 pb-4">
        <div>
          <h3 className="text-2xl font-bold text-white">{title}</h3>
          {subtitle ? <p className="text-sm text-slate-400 mt-1">{subtitle}</p> : null}
        </div>
        <span className="text-sm text-slate-400">{items.length} course{items.length === 1 ? '' : 's'}</span>
      </div>
      {items.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white/[0.03] border border-dashed border-white/10 text-slate-400">
          {empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
          {items.map((c) => <CourseRow key={c.id} course={c} />)}
        </div>
      )}
    </section>
  );

  const bundleList = (bundles || []).filter((b) => {
    if (!q) return true;
    return String(b.title || '').toLowerCase().includes(q);
  });

  if (selectedBundle) {
    const ids = (selectedBundle.courseIds || selectedBundle.course_ids || []).map(String);
    const included = (courses || []).filter((c) => ids.includes(String(c.id)));
    return (
      <div className="space-y-6">
        <button type="button" onClick={() => setSelectedBundle(null)} className="text-sm text-[#00CBB8] hover:text-[#7ef2d6]">← Back to courses</button>
        <div className="rounded-3xl bg-white/[0.04] border border-white/10 p-6 sm:p-8">
          <p className="text-sm font-semibold text-[#00CBB8] uppercase tracking-[0.18em] mb-2">Course Bundle</p>
          <h3 className="text-3xl font-bold text-white">{selectedBundle.title || 'Bundle'}</h3>
          <p className="text-slate-400 mt-3">{included.length} included course{included.length === 1 ? '' : 's'}{Number(selectedBundle.discountPercent || selectedBundle.discount_percent) > 0 ? ` • ${Number(selectedBundle.discountPercent || selectedBundle.discount_percent)}% discount` : ''}</p>
        </div>
        {included.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white/[0.03] border border-dashed border-white/10 text-slate-400">No course details available for this bundle yet.</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
            {included.map((c) => <CourseRow key={c.id} course={c} />)}
          </div>
        )}
      </div>
    );
  }

  if (selected) {
    const course = selected;
    const sub = byCourse.get(String(course.id));
    const freeCourse = isFree(course);
    const approved = sub && (sub.status === 'active' || sub.status === 'partial_access' || sub.active);
    const pending = sub && (sub.status === 'payment_pending' || (!sub.active && sub.status !== 'payment_rejected'));
    const rejected = sub && sub.status === 'payment_rejected';
    const thumb = resolveMediaUrl(course.thumbnail || course.cover) || course.thumbnail || course.cover;
    return (
      <div className="space-y-6">
        <button type="button" onClick={() => setSelected(null)} className="text-sm text-[#00CBB8] hover:text-[#7ef2d6]">← Back to courses</button>
        <div className="rounded-3xl bg-white/[0.04] border border-white/10 overflow-hidden">
          <div className="h-56 sm:h-72 bg-gradient-to-br from-[#0f2742] to-[#13213a]">
            {thumb ? <img src={thumb} alt="" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-500"><IconBookOpen className="w-12 h-12" /></div>}
          </div>
          <div className="p-6 sm:p-8 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${freeCourse ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-white/10 text-white border border-white/15'}`}>{freeCourse ? 'Free' : `$${Number(course.price || 0).toLocaleString()}`}</span>
                  {course.level ? <span className="px-3 py-1 rounded-full text-xs bg-white/5 border border-white/10 text-slate-300">{course.level}</span> : null}
                  <StatusBadge subscription={sub} />
                </div>
                <h3 className="text-3xl font-bold text-white">{course.title}</h3>
                <p className="text-slate-400 mt-3 leading-relaxed max-w-3xl">{course.description || 'No description available for this course yet.'}</p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                {approved ? (
                  <button type="button" onClick={() => onLearn(course.id)} className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] text-black font-semibold">Learn now</button>
                ) : freeCourse ? (
                  <button type="button" disabled={busyId === course.id} onClick={() => enrollFree(course)} className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] text-black font-semibold disabled:opacity-50">
                    {busyId === course.id ? 'Enrolling…' : (rejected ? 'Enroll again (free)' : 'Enroll for free')}
                  </button>
                ) : pending ? (
                  <span className="px-5 py-3 rounded-xl bg-yellow-500/10 text-yellow-300 border border-yellow-500/20">Waiting for admin approval</span>
                ) : (
                  <button type="button" onClick={() => onCheckout(course)} className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] text-black font-semibold">
                    {rejected ? 'Resubmit payment' : 'Subscribe / Pay'}
                  </button>
                )}
              </div>
            </div>
            {pending ? <p className="text-sm text-yellow-200/90 bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4">Payment submitted. Admin/sub-admin must approve before you can see lessons. You can track status in <button type="button" onClick={() => { setSelected(null); }} className="underline">My Courses</button>.</p> : null}
            {rejected ? <p className="text-sm text-red-200/90 bg-red-500/10 border border-red-500/20 rounded-xl p-4">Payment was rejected. Please resubmit payment proof from checkout.</p> : null}
            {msg ? <div className="p-4 rounded-xl bg-[#00CBB8]/10 border border-[#00CBB8]/30 text-[#9ff3e8] text-sm">{msg}</div> : null}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4"><div className="text-sm text-slate-400">Price</div><div className="text-white font-semibold mt-1">{freeCourse ? 'Free' : `$${Number(course.price || 0).toLocaleString()}`}</div></div>
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4"><div className="text-sm text-slate-400">Level</div><div className="text-white font-semibold mt-1">{course.level || 'All levels'}</div></div>
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4"><div className="text-sm text-slate-400">Lessons</div><div className="text-white font-semibold mt-1">{course.lessonCount || '—'}</div></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="rounded-3xl bg-white/[0.04] border border-white/10 p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row gap-6 lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#00CBB8] uppercase tracking-[0.18em] mb-2">Course Catalog</p>
            <h3 className="text-3xl font-bold text-white">Browse Courses</h3>
            <p className="text-slate-400 mt-3 leading-relaxed">
              Find free courses, recommended picks, bundles, and all courses from teachers and admins. Free courses start immediately. Paid courses unlock after admin/sub-admin approves your payment.
            </p>
          </div>
          <div className="w-full lg:w-[420px]">
            <label className="block text-sm text-slate-300 mb-2" htmlFor="course-search">Search courses</label>
            <input
              id="course-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, description, or category..."
              className="w-full px-4 py-3.5 bg-[#0b1222] border border-white/10 rounded-xl text-white placeholder-gray-500 focus:border-[#00CBB8] focus:outline-none focus:ring-2 focus:ring-[#00CBB8]/20"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-6">
          {[
            { id: 'all', label: 'All', count: filtered.length },
            { id: 'free', label: 'Free', count: free.length },
            { id: 'recommended', label: 'Recommended', count: recommended.length },
            { id: 'bundles', label: 'Bundles', count: bundleList.length },
            { id: 'paid', label: 'Paid', count: others.length },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${
                filter === tab.id
                  ? 'bg-[#00CBB8]/15 border-[#00CBB8]/50 text-[#7ef2d6]'
                  : 'bg-white/[0.03] border-white/10 text-slate-300 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {tab.label} <span className="ml-1 text-xs opacity-80">{tab.count}</span>
            </button>
          ))}
        </div>
      </div>

      {msg ? <div className="p-4 rounded-xl bg-[#00CBB8]/10 border border-[#00CBB8]/30 text-[#9ff3e8] text-sm">{msg}</div> : null}

      {(filter === 'all' || filter === 'free') && (
        <Section title="Free Courses" subtitle="Start learning right away — no payment needed." items={free} empty="No free courses available right now." />
      )}
      {(filter === 'all' || filter === 'recommended') && (
        <Section title="Recommended Courses" subtitle="Featured picks selected for students." items={recommended} empty="No recommended courses yet." />
      )}

      {(filter === 'all' || filter === 'bundles') && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-white/10 pb-4">
            <div>
              <h3 className="text-2xl font-bold text-white">Course Bundles</h3>
              <p className="text-sm text-slate-400 mt-1">Grouped course packages with bundle pricing.</p>
            </div>
            <span className="text-sm text-slate-400">{bundleList.length} bundle{bundleList.length === 1 ? '' : 's'}</span>
          </div>
          {bundleList.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white/[0.03] border border-dashed border-white/10 text-slate-400">No bundles available.</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
              {bundleList.map((b) => (
                <button type="button" key={b.id} onClick={() => setSelectedBundle(b)} className="text-left p-6 rounded-3xl bg-white/[0.04] border border-white/10 hover:border-[#00CBB8]/40 hover:bg-white/[0.06] transition-all">
                  <div className="w-12 h-12 rounded-2xl bg-[#00CBB8]/10 border border-[#00CBB8]/20 flex items-center justify-center text-[#00CBB8] mb-4">
                    <IconBookOpen className="w-6 h-6" />
                  </div>
                  <h4 className="text-xl font-semibold text-white">{b.title || 'Bundle'}</h4>
                  <p className="text-sm text-slate-400 mt-2">{(b.courseIds || b.course_ids || []).length} included courses</p>
                  {Number(b.discountPercent || b.discount_percent) > 0 ? (
                    <p className="text-sm text-[#00CBB8] mt-3 font-medium">{Number(b.discountPercent || b.discount_percent)}% discount</p>
                  ) : null}
                  <p className="text-sm text-slate-400 mt-4 leading-relaxed">Click to view included courses.</p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {(filter === 'all' || filter === 'paid') && (
        <Section title="All Courses" subtitle="Every paid course available to subscribe to." items={others} empty="No paid courses found." />
      )}
    </div>
  );
}

function MeetingInbox({ notifications, user }) {
  const myEmail = String(user?.email || '').toLowerCase();
  const myRequests = notifications
    .filter((n) => n.type === 'meeting' && String(n.fromEmail || '').toLowerCase() === myEmail)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const replies = notifications
    .filter((n) => n.type === 'meeting_reply' && String(n.toEmail || '').toLowerCase() === myEmail)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
          <IconCalendar className="text-[#00CBB8]" /> Replies from Teachers & Admin
        </h3>
        {replies.length === 0 ? (
          <div className="p-6 bg-white/[0.05] rounded-xl border border-dashed border-white/10 text-center text-gray-500 text-sm">
            No replies yet. Request a 1-on-1 meeting from any of your courses.
          </div>
        ) : (
          <div className="space-y-3">
            {replies.map((n) => (
              <div key={n.id} className="p-4 bg-gradient-to-br from-indigo-500/10 to-purple-500/5 border border-indigo-400/25 rounded-xl fade-in-up">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <span className="text-sm font-semibold text-indigo-300">📣 {n.fromEmail}</span>
                  <span className="text-xs text-gray-500">{new Date(n.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-[#475069] text-sm">{n.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
      <div>
        <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
          <IconBell className="text-[#00CBB8]" /> My Requests
        </h3>
        {myRequests.length === 0 ? (
          <div className="p-6 bg-white/[0.05] rounded-xl border border-dashed border-white/10 text-center text-gray-500 text-sm">
            You haven&apos;t requested any private meetings yet.
          </div>
        ) : (
          <div className="space-y-3">
            {myRequests.map((n) => (
              <div key={n.id} className="p-4 bg-white/[0.05] rounded-xl border border-white/10 flex items-start justify-between gap-4">
                <div>
                  <p className="text-[#475069] text-sm">{n.message}</p>
                  <div className="text-xs text-gray-500 mt-1.5">{new Date(n.createdAt).toLocaleString()}</div>
                </div>
                <span className={`flex-shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${n.handled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                  {n.handled ? (
                    <span className="flex items-center gap-1"><IconCheck className="text-xs" /> Answered</span>
                  ) : (
                    'Pending'
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function UserDashboard() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [courses, setCourses] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('courses');
  const [learningCourseId, setLearningCourseId] = useState(null);
  const [checkoutCourse, setCheckoutCourse] = useState(null);
  const [user] = useState(() => getStoredUser());
  const [navOpen, setNavOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    loadData();
  }, [user, navigate]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [courseData, subData, reviewData, noteData, bundleData] = await Promise.all([
        fetchCourses().catch(() => []),
        fetchSubscriptions().catch(() => []),
        fetchReviews().catch(() => []),
        listNotifications().catch(() => []),
        fetchBundles().catch(() => []),
      ]);

      setCourses(Array.isArray(courseData) ? courseData : courseData.results || []);
      setSubscriptions(Array.isArray(subData) ? subData : subData.results || []);
      setReviews(Array.isArray(reviewData) ? reviewData : reviewData.results || []);
      setNotifications(Array.isArray(noteData) ? noteData : []);
      setBundles(Array.isArray(bundleData) ? bundleData : bundleData.results || []);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  const getUserReviewForCourse = (courseId) => {
    return reviews.find(r => r.courseId === courseId && r.userId === user?.id);
  };

  const handleReviewClick = (course) => {
    setSelectedCourse(course);
    setIsModalOpen(true);
  };

  const handleReviewSubmit = async (reviewData) => {
    const existingReview = getUserReviewForCourse(selectedCourse.id);
    
    if (existingReview) {
      await updateReview(existingReview.id, reviewData);
    } else {
      await createReview(reviewData);
    }
    await loadData();
  };

  const handleDeleteReview = async (reviewId) => {
    if (!confirm('Are you sure you want to delete this review?')) return;
    
    try {
      await deleteReview(reviewId);
      await loadData();
    } catch (err) {
      console.error('Failed to delete review:', err);
      alert('Failed to delete review');
    }
  };

  const handleLogout = async () => {
    await logout();
  };

  const entries = subscriptions
    .filter(sub => !user || sub.userEmail === user.email)
    .map(sub => ({
      subscription: sub,
      course: courses.find(c => String(c.id) === String(sub.courseId)),
    }))
    .filter(entry => entry.course);

  const myReviews = reviews.filter(r => r.userId === user?.id);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#05060f] via-[#091124] to-[#0a152e] text-white flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#00CBB8]/20 border-t-[#00CBB8] rounded-full animate-spin"></div>
      </div>
    );
  }

  const meetingBadge = notifications.filter(
    (n) => n.type === 'meeting_reply' && String(n.toEmail || '').toLowerCase() === String(user?.email || '').toLowerCase()
  ).length;

  const userTabs = [
    { id: 'courses', label: 'My Courses', icon: IconBookOpen },
    { id: 'browse', label: 'Courses', icon: IconBookOpen },
    { id: 'reviews', label: 'My Reviews', icon: IconStar },
    { id: 'meetings', label: 'Meetings', icon: IconBell },
    { id: 'support', label: 'Contact Support', icon: IconEdit },
    { id: 'help', label: 'Help Center', icon: IconCalendar },
    { id: 'settings', label: 'Settings', icon: IconLock },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#05060f] via-[#091124] to-[#0a152e] text-white">
      <div className="relative z-10 flex">
        <aside
          className={`flex flex-col border-r border-white/10 bg-[#0d1426]/85 backdrop-blur-xl transition-[width,transform] duration-300 ease-in-out
            fixed inset-y-0 left-0 z-50 w-64
            ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
            lg:static lg:z-auto lg:translate-x-0 ${navOpen ? 'lg:w-64' : 'lg:w-[84px]'}`}
        >
          <button
            type="button"
            onClick={() => {
              setNavOpen((v) => !v);
              setMobileOpen(false);
            }}
            title="Toggle sidebar"
            aria-label={navOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            className="flex items-center gap-3 p-5 w-full text-left hover:bg-white/5 transition-colors tap"
          >
            <img src={LOGO} alt="K-Hub" className="w-9 h-9 rounded-full ring-1 ring-white/15 shrink-0" />
            {navOpen && (
              <div className="min-w-0">
                <h2 className="text-xl font-bold font-Lexend leading-tight truncate text-white">
                  <span className="text-white">Khub </span>
                  <span className="text-[#00CBB8]">User</span>
                </h2>
                <p className="text-[10px] text-slate-300 uppercase tracking-widest font-Poppins">
                  {user?.username || 'User'} Portal
                </p>
              </div>
            )}
          </button>
          <div className="flex-1 overflow-y-auto py-4">
            <nav className="space-y-1 px-3">
              {userTabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setActiveTab(t.id);
                    setLearningCourseId(null);
                    setCheckoutCourse(null);
                    setMobileOpen(false);
                  }}
                  title={!navOpen ? t.label : undefined}
                  className={`relative w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all ${
                    navOpen ? '' : 'justify-start'
                  } ${
                    activeTab === t.id
                      ? 'bg-[#00CBB8]/10 border border-[#00CBB8]/50 text-white font-medium'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <t.icon className="w-5 h-5 shrink-0" />
                  {navOpen && <span className="truncate">{t.label}</span>}
                  {t.id === 'meetings' && meetingBadge > 0 && (
                    navOpen ? (
                      <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-pink-500 to-red-500 text-white">
                        {meetingBadge}
                      </span>
                    ) : (
                      <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-gradient-to-r from-pink-500 to-red-500" />
                    )
                  )}
                </button>
              ))}
              <Link
                to="/"
                title={!navOpen ? 'Public site' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all text-slate-400 hover:text-white hover:bg-white/5 ${navOpen ? '' : 'justify-start'}`}
              >
                <IconBookOpen className="w-5 h-5 shrink-0" />
                {navOpen && <span className="truncate">Public Site</span>}
              </Link>
            </nav>
          </div>
          <div className={`p-4 border-t border-white/10 ${navOpen ? '' : 'flex flex-col items-center gap-3'}`}>
            <button
              onClick={handleLogout}
              title={!navOpen ? 'Logout' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2 bg-red-500/10 text-red-500 hover:bg-red-500/20 rounded-lg text-sm transition-colors ${navOpen ? 'mt-2' : 'mt-2 justify-start'}`}
            >
              <IconLogout className="w-5 h-5 shrink-0" />
              {navOpen && <span>Logout</span>}
            </button>
          </div>
        </aside>
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-12 py-8">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-12">
              <div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    aria-label="Open navigation"
                    className="tap shrink-0 flex items-center rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 lg:hidden"
                  >
                    <img src={LOGO} alt="K-Hub" className="w-7 h-7 rounded-full ring-1 ring-white/15" />
                  </button>
                  <h1 className="text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#7ef2d6] via-[#d6a5ff] to-[#8fd8ff]">
                    User Dashboard
                  </h1>
                </div>
                <p className="text-slate-400 mt-2 text-lg">
                  Welcome back, {user?.username || 'User'}! Manage your courses and reviews.
                </p>
              </div>
            </div>
            <div className="min-h-[400px]">
              {activeTab === 'courses' && (
                <div className="space-y-6">
                  {checkoutCourse ? (
                    <div className="space-y-4">
                      <button type="button" onClick={() => setCheckoutCourse(null)} className="text-sm text-[#00CBB8] hover:text-[#7ef2d6]">← Back to My Courses</button>
                      <Checkout
                        course={checkoutCourse}
                        embedded
                        onDone={async () => { setCheckoutCourse(null); await loadData(); setActiveTab('courses'); }}
                      />
                    </div>
                  ) : learningCourseId ? (
                    <CourseAccess
                      courseId={learningCourseId}
                      embedded
                      onBack={() => setLearningCourseId(null)}
                    />
                  ) : entries.length === 0 ? (
                    <div className="py-16 text-center text-gray-500 bg-white/[0.05] rounded-2xl border border-dashed border-white/10">
                      <IconBookOpen className="text-4xl mx-auto mb-4 text-gray-600" />
                      <p className="text-lg">No enrolled courses yet.</p>
                      <p className="text-sm mt-2">Open the <button type="button" onClick={() => setActiveTab('browse')} className="text-[#00CBB8] underline underline-offset-2">Courses</button> tab to browse and subscribe.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {entries.map(({ course, subscription }) => (
                        <CourseCard
                          key={subscription.id}
                          course={course}
                          subscription={subscription}
                          userReview={getUserReviewForCourse(course.id)}
                          onReview={handleReviewClick}
                          onLearn={(id) => { setCheckoutCourse(null); setLearningCourseId(String(id)); }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'browse' && (
                <BrowseCourses
                  courses={courses}
                  bundles={bundles}
                  subscriptions={subscriptions}
                  user={user}
                  onEnrolled={loadData}
                  onLearn={(id) => { setCheckoutCourse(null); setLearningCourseId(String(id)); setActiveTab('courses'); }}
                  onCheckout={(course) => { setLearningCourseId(null); setCheckoutCourse(course); setActiveTab('courses'); }}
                />
              )}

              {activeTab === 'reviews' && (
                <MyReviews reviews={myReviews} onDelete={handleDeleteReview} />
              )}

              {activeTab === 'meetings' && (
                <MeetingInbox notifications={notifications} user={user} />
              )}

              {activeTab === 'support' && (
                <div className="max-w-4xl">
                  <Support embedded />
                </div>
              )}

              {activeTab === 'help' && (
                <div className="max-w-5xl">
                  <Help embedded />
                </div>
              )}

              {activeTab === 'settings' && (
                <div className="max-w-xl">
                  <ChangePasswordForm />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {isModalOpen && selectedCourse && (
        <ReviewModal
          course={selectedCourse}
          userReview={getUserReviewForCourse(selectedCourse.id)}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedCourse(null);
          }}
          onSubmit={handleReviewSubmit}
        />
      )}

    </div>
  );
}