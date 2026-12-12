import { useState, useEffect } from 'react';
import { fetchSubscriptions } from '../../api/subscriptionsApi';
import { fetchCourses } from '../../api/coursesApi';

export default function StudentRoster({ user }) {
  const [subscriptions, setSubscriptions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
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

  const courseStudents = subscriptions.filter(
    (sub) =>
      selectedCourse && String(sub.courseId) === String(selectedCourse.id)
  );

  if (loading) return <div className="text-white/50 p-4">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h2 className="text-white font-semibold text-lg mb-4">Student Roster</h2>
        <div className="flex gap-4 mb-4">
          <select
            value={selectedCourse?.id || ''}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedCourse(id ? courses.find((c) => c.id === id) : null);
            }}
            className="px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
          >
            <option value="">Select a course</option>
            {myCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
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
            Students in {selectedCourse.title}
          </h3>
          {courseStudents.length === 0 ? (
            <div className="text-white/50 text-center py-8">
              No students enrolled in this course yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-white/50 text-sm">
                    <th className="pb-3 px-4">Student</th>
                    <th className="pb-3 px-4">Plan</th>
                    <th className="pb-3 px-4">Status</th>
                    <th className="pb-3 px-4">Enrolled</th>
                  </tr>
                </thead>
                <tbody>
                  {courseStudents.map((sub) => (
                    <tr key={sub.id} className="border-b border-white/10">
                      <td className="py-3 px-4 text-white">
                        {sub.userEmail}
                      </td>
                      <td className="py-3 px-4 text-white/80">
                        {sub.paymentPlan === 'half' ? 'Installment' : 'Full'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-1 rounded text-xs font-bold ${
                            sub.active
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-yellow-500/20 text-yellow-400'
                          }`}
                        >
                          {sub.active ? 'Active' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-white/80 text-sm">
                        {new Date(sub.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
