import { useState, useEffect } from 'react';
import { fetchQuizQuestions, submitQuizAttempt, fetchQuizAttempts } from '../../api/quizzesApi';
import { fetchCourses } from '../../api/coursesApi';

export default function QuizAttempt({ user }) {
  const [quizzes, setQuizzes] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [attempts, setAttempts] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchQuizzes(), fetchCourses()])
      .then(([quizzesRes, coursesRes]) => {
        setQuizzes(quizzesRes || []);
        setCourses(coursesRes || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const myCourses = courses.filter(
    (c) => String(c.author || '').toLowerCase() === String(user?.email || '').toLowerCase()
  );

  useEffect(() => {
    if (!selectedQuiz) return;
    setLoading(true);
    fetchQuizQuestions(selectedQuiz.id)
      .then(setQuestions)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedQuiz]);

  useEffect(() => {
    if (!selectedQuiz) return;
    setLoading(true);
    fetchQuizAttempts(selectedQuiz.id)
      .then(setAttempts)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedQuiz]);

  const handleAnswerChange = (questionId, optionId) => {
    setAnswers({ ...answers, [questionId]: optionId });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const answerList = Object.entries(answers).map(([questionId, optionId]) => ({
        questionId,
        optionId,
      }));
      const result = await submitQuizAttempt(selectedQuiz.id, { answers: answerList });
      setResult(result);
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="text-white/50 p-4">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h2 className="text-white font-semibold text-lg mb-4">Quiz Builder</h2>
        <div className="flex gap-4 mb-4">
          <select
            value={selectedQuiz?.id || ''}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedQuiz(id ? quizzes.find((q) => q.id === id) : null);
              setAnswers({});
              setResult(null);
            }}
            className="px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
          >
            <option value="">Select a quiz</option>
            {quizzes
              .filter((q) => myCourses.some((c) => c.id === q.courseId))
              .map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title}
                </option>
              ))}
          </select>
          {quizzes.filter((q) => myCourses.some((c) => c.id === q.courseId)).length === 0 && (
            <div className="text-xs text-white/50">No quizzes found</div>
          )}
        </div>
      </div>

      {selectedQuiz && questions.length > 0 && (
        <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
          <h3 className="text-white font-semibold text-lg mb-4">{selectedQuiz.title}</h3>
          <p className="text-white/80 text-sm mb-4">
            Passing score: {selectedQuiz.passingScore}%
          </p>
          <form onSubmit={handleSubmit} className="space-y-6">
            {questions.map((q) => (
              <div key={q.id} className="p-4 bg-white/10 rounded-xl border border-white/10 mb-4">
                <div className="text-white font-medium mb-2">{q.question}</div>
                <div className="space-y-2">
                  {q.options.map((o) => (
                    <div key={o.id} className="flex items-center gap-3">
                      <input
                        type="radio"
                        name={`question-${q.id}`}
                        value={o.id}
                        checked={answers[q.id] === o.id}
                        onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                        className="w-4 h-4 rounded bg-white/10 border border-white/50 text-[#00CBB8] focus:ring-[#00CBB8]"
                      />
                      <label className="text-white/80 text-sm">{o.optionText}</label>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-[#00CBB8] text-black font-bold hover:bg-[#5eeae4] transition-all disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Quiz'}
            </button>
          </form>
        </div>
      )}

      {result && (
        <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
          <h3 className="text-white font-semibold text-lg mb-4">Quiz Result</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-white/10 rounded-xl border border-white/10">
              <div className="text-xs text-white/50">Score</div>
              <div className="text-2xl font-bold text-white">{result.score}</div>
            </div>
            <div className="p-4 bg-white/10 rounded-xl border border-white/10">
              <div className="text-xs text-white/50">Total Points</div>
              <div className="text-2xl font-bold text-white">{result.totalPoints}</div>
            </div>
            <div className="p-4 bg-white/10 rounded-xl border border-white/10">
              <div className="text-xs text-white/50">Percentage</div>
              <div className="text-2xl font-bold text-white">{result.percentage}%</div>
            </div>
            <div className="p-4 bg-white/10 rounded-xl border border-white/10">
              <div className="text-xs text-white/50">Passing Score</div>
              <div className="text-2xl font-bold text-white">{selectedQuiz.passingScore}%</div>
            </div>
          </div>
          <div className="mt-4 p-4 rounded-lg">
            {result.passed ? (
              <div className="bg-emerald-500/20 text-emerald-400 p-3 rounded-lg">
                <span className="font-bold">✓ Passed!</span>
              </div>
            ) : (
              <div className="bg-red-500/20 text-red-400 p-3 rounded-lg">
                <span className="font-bold">✗ Not passed. Need {selectedQuiz.passingScore}% to pass.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {selectedQuiz && attempts.length > 0 && (
        <div className="bg-white/5 p-6 rounded-2xl border border-white/10 mt-6">
          <h3 className="text-white font-semibold text-lg mb-4">Previous Attempts</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-white/50 text-sm">
                  <th className="pb-3 px-4">Score</th>
                  <th className="pb-3 px-4">Passed</th>
                  <th className="pb-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a.id} className="border-b border-white/10">
                    <td className="py-3 px-4 text-white">{a.score}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-1 rounded text-xs font-bold ${
                          a.passed
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-red-500/20 text-red-400'
                        }`}
                      >
                        {a.passed ? 'Passed' : 'Failed'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-white/80 text-sm">
                      {new Date(a.completedAt || a.startedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
