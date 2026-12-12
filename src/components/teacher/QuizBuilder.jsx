import { useState, useEffect } from 'react';
import { fetchQuizzes, createQuiz, updateQuiz, deleteQuiz } from '../../api/quizzesApi';
import { fetchCourses } from '../../api/coursesApi';

export default function QuizBuilder({ user }) {
  const [quizzes, setQuizzes] = useState([]);
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({
    courseId: '',
    title: '',
    passingScore: 70,
    questions: [
      { question: '', points: 1, options: [{ optionText: '', isCorrect: false, orderIndex: 0 }] },
    ],
  });
  const [editingId, setEditingId] = useState(null);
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

  const addQuestion = () => {
    setForm({
      ...form,
      questions: [
        ...form.questions,
        { question: '', points: 1, options: [{ optionText: '', isCorrect: false, orderIndex: form.questions.length }] },
      ],
    });
  };

  const removeQuestion = (index) => {
    setForm({
      ...form,
      questions: form.questions.filter((_, i) => i !== index),
    });
  };

  const updateQuestion = (qIndex, field, value) => {
    const questions = [...form.questions];
    questions[qIndex][field] = value;
    setForm({ ...form, questions });
  };

  const addOption = (qIndex) => {
    const questions = [...form.questions];
    questions[qIndex].options.push({ optionText: '', isCorrect: false, orderIndex: questions[qIndex].options.length });
    setForm({ ...form, questions });
  };

  const removeOption = (qIndex, oIndex) => {
    const questions = [...form.questions];
    questions[qIndex].options = questions[qIndex].options.filter((_, i) => i !== oIndex);
    setForm({ ...form, questions });
  };

  const toggleCorrect = (qIndex, oIndex) => {
    const questions = [...form.questions];
    questions[qIndex].options = questions[qIndex].options.map((o, i) =>
      i === oIndex ? { ...o, isCorrect: !o.isCorrect } : o
    );
    setForm({ ...form, questions });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await updateQuiz(editingId, form);
        setEditingId(null);
      } else {
        await createQuiz(form);
      }
      setForm({
        courseId: '',
        title: '',
        passingScore: 70,
        questions: [{ question: '', points: 1, options: [{ optionText: '', isCorrect: false, orderIndex: 0 }] }],
      });
      const quizzesRes = await fetchQuizzes();
      setQuizzes(quizzesRes || []);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this quiz?')) return;
    try {
      await deleteQuiz(id);
      setQuizzes(quizzes.filter((q) => q.id !== id));
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) return <div className="text-white/50 p-4">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h2 className="text-white font-semibold text-lg mb-4">Quiz Builder</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-white/50 mb-1">Course</label>
            <select
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
            >
              <option value="">Select a course</option>
              {myCourses.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-white/50 mb-1">Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Quiz title"
              className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-white/50 mb-1">Passing Score (%)</label>
            <input
              type="number"
              value={form.passingScore}
              onChange={(e) => setForm({ ...form, passingScore: parseInt(e.target.value) || 70 })}
              className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-white/50 mb-1">Questions</label>
            {form.questions.map((q, qIndex) => (
              <div key={qIndex} className="p-3 bg-white/5 rounded-lg border border-white/10 mb-3">
                <div className="flex justify-between items-start mb-2">
                  <label className="text-xs text-white/50">Question {qIndex + 1}</label>
                  <button
                    type="button"
                    onClick={() => removeQuestion(qIndex)}
                    className="text-xs text-red-400 hover:text-red-300"
                  >
                    Remove
                  </button>
                </div>
                <input
                  value={q.question}
                  onChange={(e) => updateQuestion(qIndex, 'question', e.target.value)}
                  placeholder="Question text"
                  className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none mb-2"
                />
                <div>
                  <label className="block text-xs text-white/50 mb-1">Points</label>
                  <input
                    type="number"
                    value={q.points}
                    onChange={(e) => updateQuestion(qIndex, 'points', parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-white/50 mb-1">Options</label>
                  {q.options.map((o, oIndex) => (
                    <div key={oIndex} className="flex gap-2 mb-1">
                      <input
                        value={o.optionText}
                        onChange={(e) => {
                          const questions = [...form.questions];
                          questions[qIndex].options[oIndex].optionText = e.target.value;
                          setForm({ ...form, questions });
                        }}
                        className="flex-1 px-3 py-2 bg-white/10 border border-white/10 rounded-lg text-white focus:outline-none"
                        placeholder="Option text"
                      />
                      <input
                        type="checkbox"
                        checked={o.isCorrect}
                        onChange={() => toggleCorrect(qIndex, oIndex)}
                        className="w-4 h-4 rounded bg-white/10 border border-white/50 text-[#00CBB8] focus:ring-[#00CBB8]"
                      />
                      <label className="text-xs text-white/50">Correct answer</label>
                      <button
                        type="button"
                        onClick={() => removeOption(qIndex, oIndex)}
                        className="text-xs text-red-400 hover:text-red-300"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addOption(qIndex)}
                    className="text-xs text-[#00CBB8] hover:text-[#5eeae4]"
                  >
                    + Add option
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={addQuestion}
              className="text-xs text-[#00CBB8] hover:text-[#5eeae4] mt-2"
            >
              + Add question
            </button>
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-lg bg-[#00CBB8] text-black font-bold hover:bg-[#5eeae4] transition-all"
          >
            {editingId ? 'Update Quiz' : 'Create Quiz'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm({
                  courseId: '',
                  title: '',
                  passingScore: 70,
                  questions: [{ question: '', points: 1, options: [{ optionText: '', isCorrect: false, orderIndex: 0 }] }],
                });
              }}
              className="mt-2 w-full py-2 rounded-lg bg-white/10 text-white/70 hover:bg-white/20 transition-all"
            >
              Cancel
            </button>
          )}
        </form>
      </div>

      <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
        <h3 className="text-white font-semibold text-lg mb-4">Quizzes</h3>
        {quizzes.length === 0 ? (
          <div className="text-white/50 text-center py-8">No quizzes yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-white/50 text-sm">
                  <th className="pb-3 px-4">Title</th>
                  <th className="pb-3 px-4">Course</th>
                  <th className="pb-3 px-4">Passing Score</th>
                  <th className="pb-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {quizzes
                  .filter((q) => myCourses.some((c) => c.id === q.courseId))
                  .map((q) => {
                    const course = courses.find((c) => c.id === q.courseId);
                    return (
                      <tr key={q.id} className="border-b border-white/10">
                        <td className="py-3 px-4 text-white">{q.title}</td>
                        <td className="py-3 px-4 text-white/80">{course?.title || q.courseId}</td>
                        <td className="py-3 px-4 text-white/80">{q.passingScore}%</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => {
                              setForm({
                                courseId: q.courseId,
                                title: q.title,
                                passingScore: q.passingScore,
                                questions: q.questions || [{ question: '', points: 1, options: [{ optionText: '', isCorrect: false, orderIndex: 0 }] }],
                              });
                              setEditingId(q.id);
                            }}
                            className="px-3 py-1 bg-[#00CBB8]/20 text-[#00CBB8] rounded text-xs hover:bg-[#00CBB8]/40"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(q.id)}
                            className="ml-2 px-3 py-1 bg-red-500/20 text-red-400 rounded text-xs hover:bg-red-500/40"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
