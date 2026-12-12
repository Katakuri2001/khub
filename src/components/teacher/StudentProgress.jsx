import { useState, useEffect } from 'react';
import { fetchMyProgress } from '../../api/progressApi';
import { fetchCourses } from '../../api/coursesApi';
import { fetchSubscriptions } from '../../api/subscriptionsApi';

export default function StudentProgress({ user }) {
  const [subscriptions, setSubscriptions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [progress, setProgress] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchSubscriptions(), fetchCourses()])
      .then(([subsRes, coursesRes]) => {
        setSubscriptions(subsRes || []);
        setCourses(coursesRes || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const myCourses = courses.filter(
    (c) => String(c.author || '').toLowerCase() === String(user?.email || '').toLowerCase()
  );

  useEffect(() => {
    if (!selectedCourse) return;
    setLoading(true);
    fetchMyProgress(selectedCourse.id)
      .then((rows) => {
        const studentEmails = [...new Set(rows.map((r) => r.userEmail))];
        setProgress(rows);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedCourse]);

  const studentsInCourse = subscriptions
    .filter((sub) => String(sub.courseId) === String(selectedCourse?.id))
    .map((sub) => sub.userEmail)
    .filter((email, index, self) => self.indexOf(email) === index);

  if (loading) return <div className="text-white/50 p-4">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h2 className="text-white font-semibold text-lg mb-4">Student Progress</h2>
        <div className="flex gap-4 mb-4">
          <select
            value={selectedCourse?.id || ''}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedCourse(id ? courses.find((c) => c.id === id) : null);
              setSelectedStudent(null);
            }}
            className="px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
          >
            <option value="">Select a course</option>
            {myCourses.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
          {myCourses.length === 0 && (
            <div className="text-xs text-white/50">No courses assigned</div>
          )}
        </div>
      </div>

      {selectedCourse && (
        <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
          <h3 className="text-white font-semibold text-lg mb-4">
            Student Progress in {selectedCourse.title}
          </h3>
          {studentsInCourse.length === 0 ? (
            <div className="text-white/50 text-center py-8">
              No students enrolled in this course.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-white/50 text-sm">
                    <th className="pb-3 px-4">Student</th>
                    <th className="pb-3 px-4">Lessons Completed</th>
                    <th className="pb-3 px-4">Progress</th>
                    <th className="pb-3 px-4">Last Activity</th>
                  </tr>
                </thead>
                <tbody>
                  {studentsInCourse.map((studentEmail) => {
                    const studentProgress = progress.filter(
                      (p) => p.userEmail === studentEmail
                    );
                    const completedCount = studentProgress.length;
                    return (
                      <tr key={studentEmail} className="border-b border-white/10">
                        <td className="py-3 px-4 text-white">{studentEmail}</td>
                        <td className="py-3 px-4 text-white/80">{completedCount}</td>
                        <td className="py-3 px-4">
                          <div className="w-full bg-white/10 rounded-full h-2">
                            <div
                              className="h-2 bg-[#00CBB8] rounded-full"
                              style={{ width: `${completedCount * 20}%` }}
                            ></div>
                          </div>
                          <span className="text-xs text-white/50 ml-2">
                            {completedCount * 20}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-white/80 text-sm">
                          {completedCount > 0
                            ? new Date(
                                studentProgress[completedCount - 1]?.completedAt
                              ).toLocaleDateString()
                            : 'Never'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
