import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconStar, IconEdit, IconTrash } from './Icons';
import { fetchReviews, createReview, updateReview, deleteReview, fetchCourseRatings } from '../api/reviewsApi';
import { getStoredUser } from '../utils/auth';

function Stars({ value = 0, size = 'w-3 h-3' }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <IconStar key={i} className={`${size} ${i < Math.round(value) ? 'text-amber-400' : 'text-slate-600'}`} />
      ))}
    </div>
  );
}

export default function Reviews({ courseId = null }) {
  const [reviews, setReviews] = useState([]);
  const [ratingStats, setRatingStats] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const user = getStoredUser();

  useEffect(() => {
    loadReviews();
    if (courseId) {
      loadRatingStats();
    }
  }, [courseId]);

  const loadReviews = async () => {
    try {
      setLoading(true);
      const data = await fetchReviews(courseId);
      setReviews(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      console.error('Failed to load reviews:', err);
      setError('Failed to load reviews');
    } finally {
      setLoading(false);
    }
  };

  const loadRatingStats = async () => {
    try {
      const stats = await fetchCourseRatings(courseId);
      setRatingStats(stats);
    } catch (err) {
      console.error('Failed to load rating stats:', err);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!user) {
      setError('Please login to submit a review');
      return;
    }
    if (!comment.trim()) {
      setError('Please write a comment');
      return;
    }

    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (editing) {
        await updateReview(editing.id, { rating: Number(rating), comment: comment.trim() });
        setSuccess('Review updated successfully!');
        setEditing(null);
      } else {
        await createReview({
          course_id: courseId,
          rating: Number(rating),
          comment: comment.trim(),
        });
        setSuccess('Review submitted successfully!');
      }

      setRating(5);
      setComment('');
      await loadReviews();
      await loadRatingStats();

      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to submit review');
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (r) => {
    if (!user || (user.id !== r.userId && user.role !== 'admin')) {
      setError('You can only edit your own reviews');
      return;
    }
    setEditing(r);
    setRating(r.rating);
    setComment(r.comment);
    document.getElementById('khub-review-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const remove = async (id) => {
    if (!user) {
      setError('Please login to delete a review');
      return;
    }

    const review = reviews.find(r => r.id === id);
    if (!review || (user.id !== review.userId && user.role !== 'admin')) {
      setError('You can only delete your own reviews');
      return;
    }

    if (!confirm('Are you sure you want to delete this review?')) return;

    setLoading(true);
    try {
      await deleteReview(id);
      setSuccess('Review deleted successfully!');
      await loadReviews();
      await loadRatingStats();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete review');
    } finally {
      setLoading(false);
    }
  };

  const cancelEdit = () => {
    setEditing(null);
    setRating(5);
    setComment('');
    setError('');
  };

  const avg = ratingStats?.averageRating || (reviews.length
    ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length
    : 0);
  const totalReviews = ratingStats?.totalReviews || reviews.length;
  const canModify = (r) => user && (String(user.id) === String(r.userId) || user.role === 'admin');

  return (
    <section className="container mx-auto px-4 sm:px-6 lg:px-12 mt-14 mb-12">
      {/* Header */}
      <div className="text-center mb-8 fade-in-up">
        <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#00CBB8] font-Poppins">Reviews</span>
        <h2 className="mt-2 font-Lexend text-2xl sm:text-3xl font-bold text-white">
          Recent <span className="gradient-text">Student Reviews</span>
        </h2>
        {totalReviews > 0 && (
          <p className="mt-2 text-slate-400 text-sm font-Poppins">
            <span className="text-[#00CBB8] font-semibold">{avg.toFixed(1)}</span> average ·{' '}
            <span className="text-white font-semibold">{totalReviews}</span> review{totalReviews !== 1 ? 's' : ''}
          </p>
        )}
      </div>

      {error && (
        <div className="mb-4 max-w-xl mx-auto p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm text-center font-medium">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 max-w-xl mx-auto p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center font-medium">
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Review cards */}
        <div className="lg:col-span-2">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[0, 1].map((i) => (
                <div key={i} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 animate-pulse">
                  <div className="h-3 w-24 rounded bg-white/10 mb-3" />
                  <div className="h-3 w-full rounded bg-white/[0.07] mb-2" />
                  <div className="h-3 w-2/3 rounded bg-white/[0.06]" />
                </div>
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center">
              <p className="text-slate-400 font-Poppins text-sm">No reviews yet — be the first to share your experience.</p>
              {!user && (
                <Link to="/login" className="khub-pill-outline inline-flex mt-4 px-5 py-2 text-sm font-Poppins">
                  Sign in to review
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {reviews.slice(0, 6).map((review) => (
                <article
                  key={review.id}
                  className="reveal-card group relative rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-sm p-5 hover:border-[#00CBB8]/40 hover:-translate-y-0.5 transition-all duration-300"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <Stars value={review.rating} />
                    {canModify(review) && (
                      <div className="flex gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => startEdit(review)} title="Edit" aria-label="Edit review" className="p-1.5 rounded-lg text-[#29B9E7] hover:bg-white/5 transition-colors">
                          <IconEdit className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => remove(review.id)} title="Delete" aria-label="Delete review" className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors">
                          <IconTrash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed line-clamp-4 font-Poppins flex-1">“{review.comment}”</p>
                  <div className="mt-4 pt-3 border-t border-white/8 flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#00CBB8] to-[#5B72EE] flex items-center justify-center text-white text-xs font-bold shrink-0">
                      {(review.username || review.email || 'U').charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-white text-xs font-semibold truncate">{review.username || review.email || 'Anonymous'}</p>
                      <p className="text-slate-500 text-[10px]">
                        {review.createdAt || review.created_at
                          ? new Date(review.createdAt || review.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                          : 'Recently'}{' '}
                        · {review.rating}/5
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Write / edit form */}
        <div id="khub-review-form" className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 lg:sticky lg:top-24">
          <h3 className="font-Lexend text-lg font-bold text-white mb-4">
            {editing ? 'Edit Your Review' : 'Write a Review'}
          </h3>
          {!user ? (
            <div className="text-center py-6">
              <p className="text-slate-400 mb-4 text-sm font-Poppins">Login to share your experience.</p>
              <Link to="/login" className="btn-neon inline-flex px-5 py-2 text-sm rounded-full font-semibold">
                Login to Review
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="block text-[#00CBB8] font-semibold mb-2 text-xs uppercase tracking-wider">Rating</label>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <button key={i} type="button" onClick={() => setRating(i + 1)} aria-label={`${i + 1} stars`} className="p-1 hover:scale-110 transition-transform">
                      <IconStar className={`w-5 h-5 ${i < rating ? 'text-amber-400' : 'text-slate-600'}`} />
                    </button>
                  ))}
                  <span className="text-slate-400 ml-1 text-xs font-Poppins">{rating}/5</span>
                </div>
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your experience with this course…"
                className="khub-input resize-none h-28 text-sm"
                required
              />
              <div className="flex gap-2">
                <button type="submit" disabled={loading} className="btn-neon flex-1 py-2.5 text-sm rounded-full disabled:opacity-50 font-semibold">
                  {loading ? 'Submitting…' : editing ? 'Update Review' : 'Submit Review'}
                </button>
                {editing && (
                  <button type="button" onClick={cancelEdit} className="px-4 py-2.5 rounded-full border border-white/20 text-slate-300 text-sm hover:border-white/50 transition-colors">
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}

          {/* Compact distribution */}
          {totalReviews > 0 && (
            <div className="mt-5 pt-4 border-t border-white/10 space-y-1.5">
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = ratingStats
                  ? (stars === 5 ? ratingStats.fiveStar || 0 :
                     stars === 4 ? ratingStats.fourStar || 0 :
                     stars === 3 ? ratingStats.threeStar || 0 :
                     stars === 2 ? ratingStats.twoStar || 0 :
                     ratingStats.oneStar || 0)
                  : reviews.filter((r) => Math.floor(r.rating) === stars).length;
                const pct = totalReviews ? (count / totalReviews) * 100 : 0;
                return (
                  <div key={stars} className="flex items-center gap-2 text-[11px]">
                    <span className="text-slate-500 w-6">{stars}★</span>
                    <div className="flex-1 h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-slate-500 w-7 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
