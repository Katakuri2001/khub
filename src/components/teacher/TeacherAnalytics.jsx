import { useState, useEffect } from 'react';
import { fetchTeacherAnalytics, fetchCourseAnalytics } from '../../api/analyticsApi';

export default function TeacherAnalytics({ user }) {
  const [analytics, setAnalytics] = useState(null);
  const [courseAnalytics, setCourseAnalytics] = useState(null);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchTeacherAnalytics()
      .then(setAnalytics)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleCourseSelect = (courseId) => {
    setSelectedCourse(courseId);
    setLoading(true);
    fetchCourseAnalytics(courseId)
      .then(setCourseAnalytics)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  if (loading) return <div className="text-white/50 p-4">Loading analytics...</div>;
  if (error) return <div className="text-red-400 p-4">{error}</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h2 className="text-white font-semibold text-lg mb-4">Teacher Analytics</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-white/10 rounded-xl border border-white/10">
            <div className="text-xs text-white/50">Courses</div>
            <div className="text-2xl font-bold text-white">{analytics?.courses ?? 0}</div>
          </div>
          <div className="p-4 bg-white/10 rounded-xl border border-white/10">
            <div className="text-xs text-white/50">Students</div>
            <div className="text-2xl font-bold text-white">{analytics?.students ?? 0}</div>
          </div>
          <div className="p-4 bg-white/10 rounded-xl border border-white/10">
            <div className="text-xs text-white/50">Avg Completion</div>
            <div className="text-2xl font-bold text-white">{analytics?.avgCompletion ?? 0}%</div>
          </div>
          <div className="p-4 bg-white/10 rounded-xl border border-white/10">
            <div className="text-xs text-white/50">Avg Rating</div>
            <div className="text-2xl font-bold text-white">{analytics?.avgRating?.toFixed(1) ?? 0} / 5</div>
          </div>
        </div>
      </div>

      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h3 className="text-white font-semibold text-lg mb-4">Recent Enrollments</h3>
        <div className="text-white/50 text-sm">
          {analytics?.recentEnrollments ?? 0} new enrollments in the last 30 days
        </div>
      </div>

      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h3 className="text-white font-semibold text-lg mb-4">Course Analytics</h3>
        <div className="flex gap-4 mb-4">
          <button
            onClick={() => setSelectedCourse(null)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              !selectedCourse
                ? 'bg-[#00CBB8] text-black'
                : 'bg-white/10 text-white/70 hover:bg-white/20'
            }`}
          >
            All Courses
          </button>
          {analytics?.courses > 0 && (
            <div className="text-xs text-white/50 mt-1">
              Select a course below for detailed analytics
            </div>
          )}
        </div>
        {selectedCourse && courseAnalytics && (
          <div className="space-y-4">
            <div className="text-white font-semibold text-lg">{selectedCourse}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 bg-white/10 rounded-xl border border-white/10">
                <div className="text-xs text-white/50">Total Lessons</div>
                <div className="text-2xl font-bold text-white">{courseAnalytics.totalLessons ?? 0}</div>
              </div>
              <div className="p-4 bg-white/10 rounded-xl border border-white/10">
                <div className="text-xs text-white/50">Completed Lessons</div>
                <div className="text-2xl font-bold text-white">{courseAnalytics.completedLessons ?? 0}</div>
              </div>
              <div className="p-4 bg-white/10 rounded-xl border border-white/10">
                <div className="text-xs text-white/50">Avg Completion</div>
                <div className="text-2xl font-bold text-white">{courseAnalytics.progress ?? 0}%</div>
              </div>
              <div className="p-4 bg-white/10 rounded-xl border border-white/10">
                <div className="text-xs text-white/50">Students</div>
                <div className="text-2xl font-bold text-white">{courseAnalytics.studentCount ?? 0}</div>
              </div>
            </div>
          </div>
        )}
        {!selectedCourse && (
          <div className="text-white/50 text-sm mt-4">
            Select a course from your teaching list to view detailed analytics.
          </div>
        )}
      </div>
    </div>
  );
}
