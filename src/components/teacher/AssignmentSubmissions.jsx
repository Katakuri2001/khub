import { useState, useEffect } from 'react';
import { fetchAssignmentSubmissions, gradeSubmission } from '../../api/assignmentsApi';
import { fetchCourses } from '../../api/coursesApi';
import { fetchAssignments } from '../../api/assignmentsApi';

export default function AssignmentSubmissions({ user }) {
  const [assignments, setAssignments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [gradingId, setGradingId] = useState(null);
  const [grade, setGrade] = useState('');
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchAssignments(), fetchCourses()])
      .then(([assignmentsRes, coursesRes]) => {
        setAssignments(assignmentsRes || []);
        setCourses(coursesRes || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const myCourses = courses.filter(
    (c) => String(c.author || '').toLowerCase() === String(user?.email || '').toLowerCase()
  );

  useEffect(() => {
    if (!selectedAssignment) return;
    setLoading(true);
    fetchAssignmentSubmissions(selectedAssignment.id)
      .then(setSubmissions)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedAssignment]);

  const assignmentSubmissions = submissions.filter(
    (s) => String(s.assignmentId) === String(selectedAssignment?.id)
  );

  const handleGrade = async (e) => {
    e.preventDefault();
    try {
      await gradeSubmission(gradingId, { grade: parseInt(grade) || 0, feedback });
      setGradingId(null);
      setGrade('');
      setFeedback('');
      // Refresh submissions
      const subsRes = await fetchAssignmentSubmissions(selectedAssignment.id);
      setSubmissions(subsRes || []);
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) return <div className="text-white/50 p-4">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h2 className="text-white font-semibold text-lg mb-4">Assignment Submissions</h2>
        <div className="flex gap-4 mb-4">
          <select
            value={selectedAssignment?.id || ''}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedAssignment(id ? assignments.find((a) => a.id === id) : null);
            }}
            className="px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
          >
            <option value="">Select an assignment</option>
            {assignments
              .filter((a) => myCourses.some((c) => c.id === a.courseId))
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
          </select>
          {assignments.filter((a) => myCourses.some((c) => c.id === a.courseId)).length === 0 && (
            <div className="text-xs text-white/50">No assignments found</div>
          )}
        </div>
      </div>

      {selectedAssignment && (
        <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
          <h3 className="text-white font-semibold text-lg mb-4">
            Submissions for {selectedAssignment.title}
          </h3>
          {assignmentSubmissions.length === 0 ? (
            <div className="text-white/50 text-center py-8">
              No submissions yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-white/50 text-sm">
                    <th className="pb-3 px-4">Student</th>
                    <th className="pb-3 px-4">Submitted</th>
                    <th className="pb-3 px-4">Grade</th>
                    <th className="pb-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {assignmentSubmissions.map((s) => {
                    const isGraded = s.grade !== null && s.grade !== undefined;
                    return (
                      <tr key={s.id} className="border-b border-white/10">
                        <td className="py-3 px-4 text-white">{s.userEmail}</td>
                        <td className="py-3 px-4 text-white/80 text-sm">
                          {new Date(s.submittedAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4">
                          {isGraded ? (
                            <span className="px-2 py-1 bg-emerald-500/20 text-emerald-400 rounded text-xs">
                              {s.grade}
                            </span>
                          ) : (
                            <span className="text-yellow-400 text-xs">Not graded</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {!isGraded && (
                            <button
                              onClick={() => {
                                setGradingId(s.id);
                                setGrade('');
                                setFeedback('');
                              }}
                              className="px-3 py-1 bg-[#00CBB8]/20 text-[#00CBB8] rounded text-xs hover:bg-[#00CBB8]/40"
                            >
                              Grade
                            </button>
                          )}
                          {isGraded && (
                            <span className="text-emerald-400 text-xs">Graded</span>
                          )}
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

      {gradingId && (
        <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
          <h3 className="text-white font-semibold text-lg mb-4">Grade Submission</h3>
          <form onSubmit={handleGrade} className="space-y-4">
            <div>
              <label className="block text-xs text-white/50 mb-1">Grade (0-100)</label>
              <input
                type="number"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                min="0"
                max="100"
                className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-white/50 mb-1">Feedback</label>
              <textarea
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                rows={3}
                placeholder="Feedback for the student..."
                className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="px-4 py-2 bg-[#00CBB8] text-black font-bold rounded hover:bg-[#5eeae4] transition-all"
              >
                Save Grade
              </button>
              <button
                type="button"
                onClick={() => {
                  setGradingId(null);
                  setGrade('');
                  setFeedback('');
                }}
                className="px-4 py-2 bg-white/10 text-white/70 rounded hover:bg-white/20 transition-all"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
