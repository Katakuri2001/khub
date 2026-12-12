import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchCourses } from '../api/coursesApi';
import { fetchSubscriptions } from '../api/subscriptionsApi';
import { fetchReviews, createReview, updateReview, deleteReview } from '../api/reviewsApi';
import { listNotifications } from '../api/notificationsApi';
import { getStoredUser } from '../utils/auth';
import { useAuth } from '../hooks/useAuth';
import { IconStar, IconEdit, IconTrash, IconBookOpen, IconBell, IconCalendar, IconCheck, IconLock } from '../components/Icons';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ChangePasswordForm from '../components/common/ChangePasswordForm';

function CourseCard({ course, subscription, onReview, userReview }) {
  const progress = subscription?.progress || 0;
  const access = subscription?.active ? 'Full access' : subscription?.paymentPlan === 'two' ? 'Partial access' : 'Full access';
  const parts = course.parts || 1;
  const visible = subscription ? (subscription.active ? parts : Math.ceil(parts / 2)) : 0;
  const hasReviewed = !!userReview;

  return (
    <div className="p-5 rounded-2xl bg-gradient-to-br from-white/5 to-white/3 border border-white/10 backdrop-blur-md hover:border-[#00CBB8]/50 transition-all group relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#00CBB8]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="relative z-10">
        <div className="flex justify-between items-start mb-3">
          <h3 className="text-xl font-bold text-white">{course.title}</h3>
          {hasReviewed && (
            <span className="px-2 py-1 bg-green-500/20 text-green-400 rounded-full text-xs font-medium">
              Reviewed
            </span>
          )}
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
        
        <button
          onClick={() => onReview(course)}
          className="w-full py-2 bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] text-black font-semibold rounded-lg hover:shadow-[0_0_15px_rgba(0,240,208,0.4)] transition-all"
        >
          {hasReviewed ? 'Edit Review' : 'Write Review'}
        </button>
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
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('courses');
  const [user] = useState(() => getStoredUser());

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
      const [courseData, subData, reviewData, noteData] = await Promise.all([
        fetchCourses().catch(() => []),
        fetchSubscriptions().catch(() => []),
        fetchReviews().catch(() => []),
        listNotifications().catch(() => []),
      ]);

      setCourses(Array.isArray(courseData) ? courseData : courseData.results || []);
      setSubscriptions(Array.isArray(subData) ? subData : subData.results || []);
      setReviews(Array.isArray(reviewData) ? reviewData : reviewData.results || []);
      setNotifications(Array.isArray(noteData) ? noteData : []);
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

  const handleLogout = () => {
    logout();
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#05060f] via-[#091124] to-[#0a152e] text-white">
      <Navbar />
      <div className="container mx-auto px-4 sm:px-6 lg:px-12 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#7ef2d6] via-[#d6a5ff] to-[#8fd8ff]">
              User Dashboard
            </h1>
            <p className="text-slate-400 mt-2 text-lg">
              Welcome back, {user?.username || 'User'}! Manage your courses and reviews.
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="px-6 py-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/20 rounded-lg transition font-medium"
          >
            Logout
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-8 border-b border-white/10 pb-4">
          {[
            { id: 'courses', label: 'My Courses', icon: <IconBookOpen className="text-sm" /> },
            { id: 'reviews', label: 'My Reviews', icon: <IconStar className="text-sm" /> },
            { id: 'meetings', label: 'Meetings', icon: <IconBell className="text-sm" />, badge: notifications.filter((n) => n.type === 'meeting_reply' && String(n.toEmail || '').toLowerCase() === String(user?.email || '').toLowerCase()).length },
            { id: 'settings', label: 'Settings', icon: <IconLock className="text-sm" /> },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`relative px-6 py-2.5 rounded-full font-medium text-sm transition-all duration-300 flex items-center gap-2 ${activeTab === item.id ? 'bg-[#00CBB8]/10 text-[#00CBB8] border border-[#00CBB8]/30 shadow-[0_0_15px_rgba(0,230,208,0.1)]' : 'bg-transparent text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'}`}
            >
              {item.icon}
              {item.label}
              {item.badge > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-gradient-to-r from-pink-500 to-red-500 text-white text-[11px] font-bold flex items-center justify-center pulse-glow">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="min-h-[400px]">
          {activeTab === 'courses' && (
            <div className="space-y-6">
              {entries.length === 0 ? (
                <div className="py-16 text-center text-gray-500 bg-white/[0.05] rounded-2xl border border-dashed border-white/10">
                  <IconBookOpen className="text-4xl mx-auto mb-4 text-gray-600" />
                  <p className="text-lg">No enrolled courses yet.</p>
                  <p className="text-sm mt-2">Browse our course catalog to get started!</p>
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
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'reviews' && (
            <MyReviews reviews={myReviews} onDelete={handleDeleteReview} />
          )}

          {activeTab === 'meetings' && (
            <MeetingInbox notifications={notifications} user={user} />
          )}

          {activeTab === 'settings' && (
            <div className="max-w-xl">
              <ChangePasswordForm />
            </div>
          )}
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

      <Footer />
    </div>
  );
}