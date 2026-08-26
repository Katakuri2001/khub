import { useState, useEffect } from 'react';
import { fetchReviews, deleteReview } from '../../api/reviewsApi';
import { IconStar, IconTrash, IconFilter, IconSearch } from '../../components/Icons';

function ReviewCard({ review, onDelete, user }) {
  const canDelete = user?.role === 'admin' || user?.role === 'subadmin';
  
  return (
    <div className="p-4 bg-[#f6f8fc] rounded-xl border border-[#2F327D]/10 hover:border-[#00CBB8]/30 transition-all">
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#00CBB8] to-[#3b82f6] flex items-center justify-center text-[#2F327D] font-bold">
              {(review.username || review.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="font-semibold text-[#2F327D]">{review.username || review.email || 'Anonymous'}</div>
              <div className="text-sm text-[#696984]/90">{review.courseTitle || `Course ID: ${review.courseId}`}</div>
            </div>
          </div>
          <div className="flex items-center gap-1 text-yellow-400 mb-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <IconStar
                key={i}
                className={`text-sm ${i < review.rating ? 'text-yellow-400' : 'text-gray-600'}`}
              />
            ))}
            <span className="text-[#696984]/90 text-sm ml-2">({review.rating}/5)</span>
          </div>
          <p className="text-[#696984] text-sm line-clamp-3">{review.comment}</p>
          <div className="text-xs text-gray-500 mt-2">
            {new Date(review.createdAt || review.created_at).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
        </div>
        {canDelete && (
          <button
            onClick={() => onDelete(review.id)}
            className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
            title="Delete review"
          >
            <IconTrash className="text-base" />
          </button>
        )}
      </div>
    </div>
  );
}

export default function AdminReviews({ user }) {
  const [reviews, setReviews] = useState([]);
  const [filteredReviews, setFilteredReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRating, setFilterRating] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  useEffect(() => {
    loadReviews();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [reviews, searchTerm, filterRating, sortBy]);

  const loadReviews = async () => {
    try {
      setLoading(true);
      const data = await fetchReviews();
      setReviews(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      console.error('Failed to load reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...reviews];

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(review =>
        (review.username && review.username.toLowerCase().includes(term)) ||
        (review.email && review.email.toLowerCase().includes(term)) ||
        (review.comment && review.comment.toLowerCase().includes(term)) ||
        (review.courseTitle && review.courseTitle.toLowerCase().includes(term))
      );
    }

    // Rating filter
    if (filterRating !== 'all') {
      filtered = filtered.filter(review => review.rating === parseInt(filterRating));
    }

    // Sort
    switch (sortBy) {
      case 'newest':
        filtered.sort((a, b) => new Date(b.createdAt || b.created_at) - new Date(a.createdAt || a.created_at));
        break;
      case 'oldest':
        filtered.sort((a, b) => new Date(a.createdAt || a.created_at) - new Date(b.createdAt || b.created_at));
        break;
      case 'highest':
        filtered.sort((a, b) => b.rating - a.rating);
        break;
      case 'lowest':
        filtered.sort((a, b) => a.rating - b.rating);
        break;
      default:
        break;
    }

    setFilteredReviews(filtered);
  };

  const handleDeleteReview = async (reviewId) => {
    if (!confirm('Are you sure you want to delete this review? This action cannot be undone.')) return;
    
    try {
      await deleteReview(reviewId);
      await loadReviews();
    } catch (err) {
      console.error('Failed to delete review:', err);
      alert('Failed to delete review');
    }
  };

  const getRatingStats = () => {
    const total = reviews.length;
    if (total === 0) return null;

    const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / total;
    const ratingDistribution = [5, 4, 3, 2, 1].map(stars => ({
      stars,
      count: reviews.filter(r => r.rating === stars).length,
      percentage: (reviews.filter(r => r.rating === stars).length / total) * 100
    }));

    return { total, avgRating, ratingDistribution };
  };

  const stats = getRatingStats();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-[#2F327D]">Reviews Management</h2>
          <p className="text-[#696984]/90 text-sm">Monitor and moderate user reviews across all courses</p>
        </div>
        <button
          onClick={loadReviews}
          className="px-4 py-2 bg-[#eef1f7] hover:bg-white/20 text-[#2F327D] rounded-lg transition-colors"
        >
          Refresh
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-[#f6f8fc] rounded-xl border border-[#2F327D]/10">
            <div className="text-sm text-[#696984]/90">Total Reviews</div>
            <div className="text-2xl font-bold text-[#2F327D] mt-1">{stats.total}</div>
          </div>
          <div className="p-4 bg-[#f6f8fc] rounded-xl border border-[#2F327D]/10">
            <div className="text-sm text-[#696984]/90">Average Rating</div>
            <div className="text-2xl font-bold text-yellow-400 mt-1 flex items-center gap-2">
              {stats.avgRating.toFixed(1)}
              <IconStar className="text-base" />
            </div>
          </div>
          <div className="p-4 bg-[#f6f8fc] rounded-xl border border-[#2F327D]/10">
            <div className="text-sm text-[#696984]/90">5-Star Reviews</div>
            <div className="text-2xl font-bold text-green-400 mt-1">
              {stats.ratingDistribution[0].count}
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="p-4 bg-[#f6f8fc] rounded-xl border border-[#2F327D]/10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm text-[#696984]/90 mb-2">Search</label>
            <div className="relative">
              <IconSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search reviews..."
                className="w-full pl-10 pr-4 py-2 bg-[#f6f8fc] border border-[#2F327D]/10 rounded-lg text-[#2F327D] placeholder-gray-500 focus:border-[#00CBB8] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm text-[#696984]/90 mb-2">Filter by Rating</label>
            <select
              value={filterRating}
              onChange={(e) => setFilterRating(e.target.value)}
              className="w-full px-4 py-2 bg-[#f6f8fc] border border-[#2F327D]/10 rounded-lg text-[#2F327D] focus:border-[#00CBB8] focus:outline-none"
            >
              <option value="all">All Ratings</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-[#696984]/90 mb-2">Sort By</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-4 py-2 bg-[#f6f8fc] border border-[#2F327D]/10 rounded-lg text-[#2F327D] focus:border-[#00CBB8] focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest">Highest Rating</option>
              <option value="lowest">Lowest Rating</option>
            </select>
          </div>
        </div>
      </div>

      {/* Reviews List */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-12 h-12 border-4 border-[#00CBB8]/20 border-t-[#00CBB8] rounded-full animate-spin"></div>
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="p-12 text-center text-gray-500 bg-[#f6f8fc] rounded-xl border border-dashed border-[#2F327D]/10">
          <IconFilter className="text-4xl mx-auto mb-4 text-gray-600" />
          <p>No reviews found matching your criteria.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-sm text-[#696984]/90 mb-2">
            Showing {filteredReviews.length} of {reviews.length} reviews
          </div>
          {filteredReviews.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              onDelete={handleDeleteReview}
              user={user}
            />
          ))}
        </div>
      )}
    </div>
  );
}