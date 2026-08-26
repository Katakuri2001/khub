import { useEffect, useState } from 'react';
import { IconStar, IconEdit, IconTrash, IconComment } from './Icons';
import { fetchReviews, createReview, updateReview, deleteReview, fetchCourseRatings } from '../api/reviewsApi';
import { getStoredUser } from '../utils/auth';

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
  
  const breakdown = [5, 4, 3, 2, 1].map((stars) => {
    const count = ratingStats 
      ? (stars === 5 ? ratingStats.fiveStar || 0 :
         stars === 4 ? ratingStats.fourStar || 0 :
         stars === 3 ? ratingStats.threeStar || 0 :
         stars === 2 ? ratingStats.twoStar || 0 :
         ratingStats.oneStar || 0)
      : reviews.filter((r) => Math.floor(r.rating) === stars).length;
    
    return {
      stars,
      count,
      percentage: totalReviews ? (count / totalReviews) * 100 : 0,
    };
  });

  return (
    <section className="container mx-auto px-6 lg:px-12 mt-16 mb-12">
      <div className="glass-morphism rounded-3xl p-8 shadow-2xl">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold mb-4 gradient-text">
            Student Reviews
          </h2>
          <p className="text-[#696984] text-lg font-Poppins">See what our learners are saying about this course</p>
        </div>
        
        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-600 font-medium text-center">
            {error}
          </div>
        )}
        
        {success && (
          <div className="mb-6 p-4 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400 text-center">
            {success}
          </div>
        )}
        
        {/* Rating Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-12">
          <div className="bg-[#f6f8fc] border border-[#2F327D]/10 rounded-2xl p-8 text-center">
            <div className="text-6xl font-bold gradient-text mb-4">
              {avg ? avg.toFixed(1) : '\u2014'}
            </div>
            <div className="flex items-center justify-center gap-1 mb-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <IconStar key={i} className={`text-base ${i < Math.round(avg) ? 'text-amber-400' : 'text-gray-300'}`} />
              ))}
            </div>
            <div className="text-[#696984]">
              Based on {totalReviews} review{totalReviews !== 1 ? 's' : ''}
            </div>
          </div>
          <div className="space-y-3">
            {breakdown.map(({ stars, count, percentage }) => (
              <div key={stars} className="flex items-center gap-4">
                <div className="flex items-center gap-2 w-20">
                  <span className="text-[#2F327D]">{stars}</span>
                  <IconStar className="text-yellow-400 text-sm" />
                  <span className="text-[#696984] text-sm">({count})</span>
                </div>
                <div className="flex-1 bg-[#eef1f7] rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] h-full rounded-full transition-all duration-500"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <span className="text-[#696984] text-sm w-12 text-right">{Math.round(percentage)}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Reviews List and Form */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <h3 className="font-Poppins text-2xl font-bold"><span className="text-[#2F327D]">Recent </span><span className="text-[#00CBB8]">Reviews</span></h3>
            {loading ? (
              <div className="text-center py-12 glass-morphism rounded-xl">
                <div className="w-12 h-12 border-4 border-[#00CBB8]/20 border-t-[#00CBB8] rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-[#696984]">Loading reviews...</p>
              </div>
            ) : reviews.length === 0 ? (
              <div className="text-center py-12 glass-morphism rounded-xl">
                <IconComment className="text-2xl text-[#2F327D]/40 mx-auto mb-4" />
                <p className="text-[#696984]">No reviews yet — be the first to share your experience!</p>
              </div>
            ) : (
              reviews.slice(0, 5).map((review) => (
                <div
                  key={review.id}
                  className="bg-white rounded-xl p-6 border border-[#2F327D]/10 shadow-[var(--khub-shadow-sm)] hover-lift"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#5B72EE] to-[#29B9E7] flex items-center justify-center text-white font-bold text-lg">
                        {(review.username || review.email || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-semibold text-[#2F327D] text-lg">{review.username || review.email || 'Anonymous'}</div>
                        <div className="flex items-center gap-1 text-yellow-400 mt-1">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <IconStar
                              key={i}
                              className={`text-sm ${i < (review.rating || 0) ? 'text-amber-400' : 'text-gray-300'}`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => startEdit(review)}
                        className="p-2 text-[#00CBB8] hover:text-[#2F327D] transition-colors"
                        title="Edit review"
                      >
                        <IconEdit className="text-base" />
                      </button>
                      <button
                        onClick={() => remove(review.id)}
                        className="p-2 text-red-400 hover:text-red-300 transition-colors"
                        title="Delete review"
                      >
                        <IconTrash className="text-base" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[#696984] leading-relaxed">{review.comment}</p>
                  <div className="text-xs text-[#696984]/70 mt-4">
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
          
          {/* Review Form */}
          <div>
            <div className="glass-morphism rounded-xl p-6">
              <h3 className="font-Poppins text-2xl font-bold mb-6 text-[#2F327D]">
                {editing ? 'Edit Your Review' : 'Write a Review'}
              </h3>
              {!user ? (
                <div className="text-center py-8">
                  <p className="text-[#696984] mb-4">Please login to submit a review</p>
                  <button 
                    onClick={() => window.location.href = '/login'}
                    className="btn-neon px-6 py-2 text-white font-semibold rounded-xl"
                  >
                    Login to Review
                  </button>
                </div>
              ) : (
                <form onSubmit={submit} className="space-y-6">
                  <div>
                    <label className="block text-[#00CBB8] font-semibold mb-2">Rating</label>
                    <div className="flex items-center gap-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setRating(i + 1)}
                          className="p-1 transition-transform duration-200 hover:scale-110"
                        >
                          <IconStar className={`text-lg ${i < rating ? 'text-amber-400' : 'text-gray-300'}`} />
                        </button>
                      ))}
                      <span className="text-[#2F327D] ml-2">{rating} out of 5</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[#00CBB8] font-semibold mb-2">Your Review</label>
                    <textarea
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Share your experience with this course..."
                      className="khub-input resize-none h-32"
                      required
                    />
                  </div>
                  <div className="flex gap-4">
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-neon flex-1 py-3 text-white font-semibold rounded-xl disabled:opacity-50"
                    >
                      {loading ? 'Submitting...' : (editing ? 'Update Review' : 'Submit Review')}
                    </button>
                    {editing && (
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="px-6 py-3 bg-transparent border border-[#49BBBD] text-[#49BBBD] font-semibold rounded-xl hover:bg-[#49BBBD] hover:text-white transition-all duration-300"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}