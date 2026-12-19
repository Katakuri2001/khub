import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchCourses } from '../api/coursesApi';
import { fetchSubscriptions } from '../api/subscriptionsApi';
import { getStoredUser, setStoredUser } from '../utils/auth';
import { useAuth } from '../hooks/useAuth';
import { getApiBase, fetchWithTimeout, authHeaders, normalizeList } from '../api/request';
import { createNotification, updateNotification } from '../api/notificationsApi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ChangePasswordForm from '../components/common/ChangePasswordForm';
import { IconBook, IconUsers, IconMessage, IconCalendar, IconSettings, IconLogout, IconBarChart, IconStar, IconGraduationCap, IconClipboard, IconActivity } from '../components/Icons';
import TeacherDashboard from '../components/teacher/TeacherDashboard';
import TeacherAnalytics from '../components/teacher/TeacherAnalytics';
import StudentRoster from '../components/teacher/StudentRoster';
import StudentProgress from '../components/teacher/StudentProgress';
import AssignmentBuilder from '../components/teacher/AssignmentBuilder';
import AssignmentSubmissions from '../components/teacher/AssignmentSubmissions';
import QuizBuilder from '../components/teacher/QuizBuilder';
import QuizAttempt from '../components/teacher/QuizAttempt';
import CourseAnnouncements from '../components/teacher/CourseAnnouncements';
import TeachingCalendar from '../components/teacher/TeachingCalendar';

const LOGO = '/assets/Group%20111-DBo5oW6Z.png';

async function fetchNotifications() {
  const res = await fetchWithTimeout(`${getApiBase()}/notifications`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch notifications');
  return normalizeList(await res.json());
}

async function fetchLessons(courseId) {
  const res = await fetchWithTimeout(`${getApiBase()}/courses/${courseId}/lessons`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch lessons');
  return res.json();
}

async function createLesson(courseId, payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/courses/${courseId}/lessons`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create lesson' }));
    throw new Error(data.message || 'Failed to create lesson');
  }
  return res.json();
}

async function deleteLesson(id) {
  const res = await fetchWithTimeout(`${getApiBase()}/lessons/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to delete lesson');
  return res.json();
}

async function uploadPdf(file) {
  if (!file) return null;
  const form = new FormData();
  form.append('pdf', file);
  const res = await fetchWithTimeout(`${getApiBase()}/uploads/pdf`, {
    method: 'POST',
    credentials: 'include',
    body: form,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Upload failed' }));
    throw new Error(data.message || 'Upload failed');
  }
  return res.json();
}

const labelStyle = {
  display: 'block',
  fontSize: '0.8rem',
  fontWeight: 500,
  color: 'rgba(126,242,214,0.8)',
  marginBottom: '0.35rem',
};

const inputStyle = {
  width: '100%',
  padding: '0.65rem 0.85rem',
  borderRadius: '0.5rem',
  background: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.12)',
  color: '#fff',
  fontSize: '0.9rem',
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s ease',
};

export function LessonManager({ courseId }) {
  const [courses, setCourses] = useState([]);
  const [selectedId, setSelectedId] = useState(courseId || '');
  const [lessons, setLessons] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isFree, setIsFree] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfLink, setPdfLink] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [openLessonId, setOpenLessonId] = useState(null);

  useEffect(() => {
    loadCourses();
  }, []);

  useEffect(() => {
    selectedId ? loadLessons() : setLessons([]);
  }, [selectedId]);

  async function loadCourses() {
    setLoadingCourses(true);
    try {
      const data = await fetchCourses();
      const list = Array.isArray(data) ? data : data && Array.isArray(data.results) ? data.results : [];
      setCourses(list);
      if (!courseId && list.length > 0 && !selectedId) setSelectedId(String(list[0].id));
    } catch {
      setError('Failed to load courses');
      setCourses([]);
    }
    setLoadingCourses(false);
  }

  async function loadLessons() {
    try {
      const data = await fetchLessons(selectedId);
      const lessonsList = Array.isArray(data)
        ? data
        : data && Array.isArray(data.lessons)
          ? data.lessons
          : data && Array.isArray(data.results)
            ? data.results
            : [];
      setLessons(lessonsList);
    } catch {
      setError('Failed to load lessons');
      setLessons([]);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedId) {
      setError('Please select a course first');
      return;
    }
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      let uploaded = null;
      if (pdfFile) uploaded = await uploadPdf(pdfFile);
      const pdfUrl = uploaded ? uploaded.url : pdfLink || null;
      const payload = {
        title,
        description,
        isFree,
        videoUrl: videoUrl || null,
        pdfKey: uploaded ? uploaded.key : null,
        pdfUrl,
        pdfSize: uploaded ? uploaded.size : 0,
        orderIndex: lessons.length,
      };
      await createLesson(selectedId, payload);
      setTitle('');
      setDescription('');
      setPdfFile(null);
      setPdfLink('');
      setVideoUrl('');
      setIsFree(false);
      setSuccess('Lesson added successfully!');
      setTimeout(() => setSuccess(''), 3000);
      await loadLessons();
    } catch (err) {
      setError(err.message || 'Failed to create lesson');
    }
    setSubmitting(false);
  }

  async function handleDelete(id) {
    if (confirm('Delete this lesson? This action cannot be undone.'))
      try {
        await deleteLesson(id);
        setSuccess('Lesson deleted');
        setTimeout(() => setSuccess(''), 3000);
        await loadLessons();
      } catch {
        setError('Delete failed');
      }
  }

  const selectedCourse = courses.find((c) => String(c.id) === String(selectedId));

  return (
    <div
      style={{
        background: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%)',
        borderRadius: '1rem',
        border: '1px solid rgba(255,255,255,0.08)',
        backdropFilter: 'blur(12px)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '1.5rem',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          background: 'linear-gradient(135deg, rgba(14,165,163,0.08) 0%, rgba(107,107,255,0.08) 100%)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '0.5rem',
          }}
        >
          <div
            style={{
              width: '2.5rem',
              height: '2.5rem',
              borderRadius: '0.75rem',
              background: 'linear-gradient(135deg, #00CBB8, #5B72EE)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem',
            }}
          >
            📚
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#fff' }}>
              Lesson Manager
            </h3>
            <p style={{ margin: 0, fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>
              Upload and manage course lessons
            </p>
          </div>
        </div>
      </div>
      <div style={{ padding: '1.5rem' }}>
        <div style={{ marginBottom: '1.5rem' }}>
          <label
            style={{
              display: 'block',
              fontSize: '0.85rem',
              fontWeight: 600,
              color: '#7ef2d6',
              marginBottom: '0.5rem',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            Select Course *
          </label>
          {loadingCourses ? (
            <div
              style={{
                padding: '0.75rem',
                borderRadius: '0.5rem',
                background: 'rgba(255,255,255,0.05)',
                color: 'rgba(255,255,255,0.5)',
                fontSize: '0.9rem',
                textAlign: 'center',
              }}
            >
              <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }}>
                ⟳
              </span>{' '}
              Loading courses...
            </div>
          ) : courses.length === 0 ? (
            <div
              style={{
                padding: '1rem',
                borderRadius: '0.5rem',
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.2)',
                color: '#fca5a5',
                fontSize: '0.9rem',
                textAlign: 'center',
              }}
            >
              No courses found. Create a course first before adding lessons.
            </div>
          ) : (
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem 1rem',
                borderRadius: '0.5rem',
                background: '#0f172a',
                border: '1px solid rgba(255,255,255,0.15)',
                color: '#fff',
                fontSize: '0.95rem',
                cursor: 'pointer',
                appearance: 'menulist',
                outline: 'none',
              }}
            >
              <option value="">— Choose a course —</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} {c.status === 'draft' ? '(Draft)' : ''}{' '}
                  {c.category_name ? `[${c.category_name}]` : ''}
                </option>
              ))}
            </select>
          )}
          {selectedCourse && (
            <div
              style={{
                marginTop: '0.75rem',
                padding: '0.6rem 1rem',
                borderRadius: '0.5rem',
                background: 'rgba(0,230,208,0.08)',
                border: '1px solid rgba(0,230,208,0.15)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: '#7ef2d6',
                  background: 'rgba(0,230,208,0.15)',
                  padding: '0.2rem 0.5rem',
                  borderRadius: '0.25rem',
                }}
              >
                {selectedCourse.level || 'N/A'}
              </span>
              <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)' }}>
                {selectedCourse.title}
              </span>
              <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', marginLeft: 'auto' }}>
                {lessons.length} lesson{lessons.length !== 1 ? 's' : ''}
              </span>
            </div>
          )}
        </div>
        {selectedId && (
          <div style={{ marginBottom: '1.5rem' }}>
            <h4
              style={{
                fontSize: '0.9rem',
                fontWeight: 600,
                color: 'rgba(255,255,255,0.8)',
                marginBottom: '0.75rem',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Current Lessons ({lessons.length})
            </h4>
            {lessons.length === 0 ? (
              <div
                style={{
                  padding: '2rem',
                  borderRadius: '0.75rem',
                  border: '1px dashed rgba(255,255,255,0.1)',
                  textAlign: 'center',
                  color: 'rgba(255,255,255,0.4)',
                  fontSize: '0.9rem',
                }}
              >
                No lessons yet. Add your first lesson below.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {lessons.map((lesson, index) => (
                  <div
                    key={lesson.id}
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '0.5rem',
                      background:
                        openLessonId === lesson.id
                          ? 'rgba(255,255,255,0.06)'
                          : 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.06)',
                      transition: 'all 0.2s ease',
                      cursor: 'pointer',
                    }}
                    onClick={() => setOpenLessonId(openLessonId === lesson.id ? null : lesson.id)}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            width: '1.75rem',
                            height: '1.75rem',
                            borderRadius: '50%',
                            background: 'linear-gradient(135deg, #5B72EE, #00CBB8)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            color: '#000',
                            flexShrink: 0,
                          }}
                        >
                          {index + 1}
                        </span>
                        <span
                          style={{
                            fontSize: '0.9rem',
                            color: '#fff',
                            fontWeight: 500,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {lesson.title}
                        </span>
                        {lesson.isFree ? (
                          <span
                            style={{
                              fontSize: '0.65rem',
                              fontWeight: 700,
                              color: '#34d399',
                              background: 'rgba(52,211,153,0.15)',
                              padding: '0.15rem 0.4rem',
                              borderRadius: '0.25rem',
                              textTransform: 'uppercase',
                              flexShrink: 0,
                            }}
                          >
                            Free
                          </span>
                        ) : null}
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(lesson.id);
                        }}
                        style={{
                          background: 'rgba(239,68,68,0.1)',
                          border: '1px solid rgba(239,68,68,0.2)',
                          color: '#f87171',
                          fontSize: '0.75rem',
                          padding: '0.3rem 0.6rem',
                          borderRadius: '0.35rem',
                          cursor: 'pointer',
                          fontWeight: 500,
                          transition: 'all 0.15s ease',
                          flexShrink: 0,
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.background = 'rgba(239,68,68,0.2)';
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.background = 'rgba(239,68,68,0.1)';
                        }}
                      >
                        Delete
                      </button>
                    </div>
                    {openLessonId === lesson.id && (
                      <div
                        style={{
                          marginTop: '0.75rem',
                          paddingTop: '0.75rem',
                          borderTop: '1px solid rgba(255,255,255,0.06)',
                          fontSize: '0.85rem',
                          color: 'rgba(255,255,255,0.6)',
                        }}
                      >
                        {lesson.description && (
                          <p style={{ margin: '0 0 0.5rem' }}>{lesson.description}</p>
                        )}
                        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                          {lesson.videoUrl && (
                            <a
                              href={lesson.videoUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                color: '#8fd8ff',
                                textDecoration: 'none',
                                fontSize: '0.8rem',
                              }}
                            >
                              🎥 Video Link
                            </a>
                          )}
                          {lesson.pdfUrl && (
                            <a
                              href={lesson.pdfUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                color: '#d6a5ff',
                                textDecoration: 'none',
                                fontSize: '0.8rem',
                              }}
                            >
                              📄 PDF File
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {selectedId && (
          <>
            <div
              style={{
                height: '1px',
                background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)',
                margin: '1.5rem 0',
              }}
            />
            <h4
              style={{
                fontSize: '0.9rem',
                fontWeight: 600,
                color: 'rgba(255,255,255,0.8)',
                marginBottom: '1rem',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              ➕ Add New Lesson
            </h4>
            {error && (
              <div
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  marginBottom: '1rem',
                  background: 'rgba(239,68,68,0.1)',
                  border: '1px solid rgba(239,68,68,0.2)',
                  color: '#fca5a5',
                  fontSize: '0.85rem',
                }}
              >
                {error}
              </div>
            )}
            {success && (
              <div
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  marginBottom: '1rem',
                  background: 'rgba(52,211,153,0.1)',
                  border: '1px solid rgba(52,211,153,0.2)',
                  color: '#6ee7b7',
                  fontSize: '0.85rem',
                }}
              >
                {success}
              </div>
            )}
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Title *</label>
                <input
                  style={inputStyle}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  placeholder="Lesson title"
                />
              </div>
              <div>
                <label style={labelStyle}>Description</label>
                <textarea
                  style={{ ...inputStyle, minHeight: '5rem', resize: 'vertical' }}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief lesson description (optional)"
                />
              </div>
              <div>
                <label style={labelStyle}>Video Link (YouTube, Vimeo, etc.)</label>
                <input
                  style={inputStyle}
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=..."
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Upload PDF (Max 100MB)</label>
                  <input
                    style={{ ...inputStyle, padding: '0.5rem' }}
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setPdfFile(e.target.files[0])}
                  />
                </div>
                <div>
                  <label style={labelStyle}>OR Paste PDF Link</label>
                  <input
                    style={{ ...inputStyle, opacity: pdfFile ? 0.4 : 1 }}
                    value={pdfLink}
                    onChange={(e) => setPdfLink(e.target.value)}
                    placeholder="https://..."
                    disabled={!!pdfFile}
                  />
                </div>
              </div>
              <div>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    color: '#7ef2d6',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isFree}
                    onChange={(e) => setIsFree(e.target.checked)}
                    style={{ accentColor: '#00CBB8' }}
                  />
                  Mark as Free Preview
                </label>
              </div>
              <button
                type="submit"
                disabled={submitting || !title}
                style={{
                  padding: '0.75rem 1.5rem',
                  borderRadius: '0.5rem',
                  background: submitting
                    ? 'rgba(255,255,255,0.1)'
                    : 'linear-gradient(135deg, #00CBB8, #5B72EE)',
                  color: submitting ? 'rgba(255,255,255,0.5)' : '#000',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  border: 'none',
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s ease',
                  alignSelf: 'flex-start',
                }}
              >
                {submitting ? '⟳ Uploading...' : '+ Add Lesson'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function TeacherPortal({ user }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [tab, setTab] = useState('courses');
  const [navOpen, setNavOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userData, setUserData] = useState(user || getStoredUser());
  const [showPwd, setShowPwd] = useState(false);
  const [courses, setCourses] = useState([]);
  const [subs, setSubs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyTo, setReplyTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replySending, setReplySending] = useState(false);

  useEffect(() => {
    const current = userData || getStoredUser();
    if (!current || current.role !== 'teacher') {
      navigate('/');
      return;
    }
  }, [userData, navigate]);

  useEffect(() => {
    loadData();
  }, [userData]);

  const loadData = async () => {
    setLoading(true);
    try {
      const courseData = await fetchCourses();
      const all = Array.isArray(courseData) ? courseData : courseData.results || [];
      const myEmail = String(userData?.email || '').toLowerCase();
      const mine = all.filter(
        (course) => String(course.author || '').toLowerCase() === myEmail || String(course.instructor_id) === String(userData.id),
      );
      setCourses(mine);
      const subData = await fetchSubscriptions();
      setSubs(Array.isArray(subData) ? subData : subData.results || []);
      const notes = await fetchNotifications();
      setNotifications(Array.isArray(notes) ? notes : notes.results || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const meetingRequests = notifications.filter((n) => n.type === 'meeting' && !n.handled);
  const handledMeetings = notifications.filter((n) => (n.type === 'meeting' && n.handled) || n.type === 'meeting_reply').slice(0, 10);

  const sendReply = async (note) => {
    if (!replyText.trim()) return;
    setReplySending(true);
    try {
      await createNotification({
        type: 'meeting_reply',
        to: note.fromEmail,
        message: `Re: "${String(note.message).slice(0, 60)}" — ${replyText.trim()}`,
      });
      await updateNotification(note.id, { handled: true });
      setReplyTo(null);
      setReplyText('');
      await loadData();
    } catch (err) {
      console.error('Failed to reply', err);
      alert('Failed to send reply');
    } finally {
      setReplySending(false);
    }
  };

  const saveProfile = () => {
    setStoredUser(userData);
    alert('Account updated');
  };

  const handleLogout = async () => {
    await logout();
  };

  const renderCourses = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {courses.map((course) => (
          <div
            key={course.id}
            className="p-5 rounded-2xl bg-white/[0.05] border border-white/10 hover:border-[#00CBB8]/50 transition-all backdrop-blur-md group relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-[#00CBB8]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">
              <h3 className="text-xl font-bold text-white mb-2">{course.title}</h3>
              <p className="text-sm text-slate-400 line-clamp-2 mb-4">{course.description}</p>
              <div className="flex justify-between items-center mt-4">
                <span className="px-3 py-1 bg-white/10 rounded-full text-xs font-medium text-[#00CBB8]">
                  {course.status || 'Draft'}
                </span>
                <span className="text-sm font-semibold text-white">
                  {`$${course.price || 0}`}
                </span>
              </div>
            </div>
          </div>
        ))}
        {courses.length === 0 && (
          <div className="col-span-full py-12 text-center text-gray-500 bg-white/[0.05] rounded-2xl border border-dashed border-white/10">
            No courses assigned to you yet. Admin needs to create a course and tag your account.
          </div>
        )}
      </div>
      <div className="mt-8">
        <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#7ef2d6] to-[#8fd8ff] mb-4">
          Manage My Lessons
        </h3>
        <p className="text-slate-400 mb-6">
          Select a course ID from above to edit its lessons, add PDFs, or attach videos.
        </p>
        <LessonManager courseId={courses[0]?.id || ''} />
      </div>
    </div>
  );

  const renderSubscribers = () => (
    <div className="bg-white/[0.05] rounded-2xl border border-white/10 p-6 backdrop-blur-md">
      <h3 className="text-xl font-bold text-white mb-4">Course Subscribers</h3>
      <div className="overflow-x-auto khub-table--cards">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 text-slate-400 text-sm">
              <th className="pb-3 px-4">Student</th>
              <th className="pb-3 px-4">Course</th>
              <th className="pb-3 px-4">Plan</th>
              <th className="pb-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {subs.map((sub) => {
              const course = courses.find((c) => String(c.id) === String(sub.courseId));
              return (
                <tr key={sub.id} className="border-b border-white/10 hover:bg-white/5 transition">
                  <td className="py-4 px-4 font-medium text-white" data-label="Student">{sub.userEmail}</td>
                  <td className="py-4 px-4 text-slate-300 text-sm" data-label="Course">{course ? course.title : sub.courseId}</td>
                  <td className="py-4 px-4 text-[#00CBB8]" data-label="Plan">{sub.paymentPlan === 'half' ? '2-time' : 'Full'}</td>
                  <td className="py-4 px-4" data-label="Status">
                    <span
                      className={`px-2 py-1 rounded text-xs font-bold ${sub.active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-yellow-500/20 text-yellow-400'}`}
                    >
                      {sub.active ? 'Active' : 'Pending Review'}
                    </span>
                  </td>
                </tr>
              );
            })}
            {subs.length === 0 && (
              <tr>
                <td colSpan="4" className="py-8 text-center text-gray-500">
                  No subscribers found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderComments = () => (
    <div className="bg-white/[0.05] rounded-2xl border border-white/10 p-6 backdrop-blur-md">
      <h3 className="text-xl font-bold text-white mb-4">Course Feedback & Comments</h3>
      <div className="space-y-4">
        <div className="p-4 bg-white/[0.05] rounded-xl border-l-[3px] border-[#5B72EE]">
          <p className="text-white">&quot;The React modules are incredibly well explained!&quot;</p>
          <div className="mt-2 text-sm text-slate-400 flex justify-between">
            <span>Posted by: john.doe@example.com</span>
            <span>Course: Advanced React Design</span>
          </div>
        </div>
        <div className="p-4 bg-white/[0.05] rounded-xl border-l-[3px] border-[#00CBB8]">
          <p className="text-white">
            &quot;Can we get a PDF for the third lesson? The video was clear but I want notes.&quot;
          </p>
          <div className="mt-2 text-sm text-slate-400 flex justify-between">
            <span>Posted by: alice.w@example.com</span>
            <span>Course: UI/UX Principles</span>
          </div>
        </div>
      </div>
    </div>
  );

  const renderAppointments = () => (
    <div className="space-y-6">
      <div className="bg-white/[0.05] rounded-2xl border border-white/10 p-6 backdrop-blur-md">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-white">Meeting Requests</h3>
          <span className="px-3 py-1 rounded-full bg-[#00CBB8]/10 text-[#00CBB8] text-sm font-semibold border border-[#00CBB8]/30">
            {meetingRequests.length} pending
          </span>
        </div>
        {meetingRequests.length === 0 ? (
          <div className="py-10 text-center text-gray-500 border border-dashed border-white/10 rounded-xl">
            No pending meeting requests right now.
          </div>
        ) : (
          <div className="space-y-4">
            {meetingRequests.map((note) => (
              <div key={note.id} className="p-4 rounded-xl bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-sm)] hover:border-[#00CBB8]/40 transition-all">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                  <span className="font-semibold text-white">{note.fromEmail}</span>
                  <span className="text-xs text-gray-500">{new Date(note.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-slate-300 text-sm">{note.message}</p>
                {replyTo === note.id ? (
                  <div className="mt-3 space-y-3">
                    <textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Propose a time or share the Zoom link..."
                      rows={3}
                      className="w-full px-4 py-2.5 bg-white/[0.05] border border-white/10 focus:border-[#00CBB8] rounded-lg text-white text-sm outline-none transition resize-none"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => sendReply(note)}
                        disabled={replySending || !replyText.trim()}
                        className="px-4 py-2 bg-gradient-to-r from-[#00F0D0] to-[#5B72EE] text-black font-bold rounded-lg text-sm hover:shadow-[0_0_15px_rgba(0,240,208,0.4)] transition disabled:opacity-50"
                      >
                        {replySending ? 'Sending...' : 'Send & Notify'}
                      </button>
                      <button onClick={() => setReplyTo(null)} className="px-4 py-2 bg-white/10 rounded-lg text-sm hover:bg-white/20 transition">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => { setReplyTo(note.id); setReplyText(''); }}
                    className="mt-3 px-4 py-1.5 rounded-lg text-sm font-medium bg-[#00CBB8]/10 text-[#00CBB8] border border-[#00CBB8]/30 hover:bg-[#00CBB8]/20 transition"
                  >
                    Reply to student
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {handledMeetings.length > 0 && (
          <div className="bg-white/[0.05] rounded-2xl border border-white/10 p-6 backdrop-blur-md">
            <h3 className="text-xl font-bold text-white mb-4">Recent History</h3>
            <div className="space-y-3">
              {handledMeetings.map((note) => (
                <div key={note.id} className="p-3.5 rounded-xl bg-black/30 border border-white/10 flex items-start justify-between gap-4 opacity-80">
                  <div>
                    <div className="text-sm font-medium text-white">{note.type === 'meeting_reply' ? `You → ${note.toEmail}` : note.fromEmail}</div>
                    <div className="text-xs text-slate-400 mt-1 line-clamp-2">{note.message}</div>
                  </div>
                  <span className={`flex-shrink-0 text-xs px-2 py-1 rounded-full ${note.type === 'meeting_reply' ? 'bg-indigo-500/20 text-indigo-300' : 'bg-emerald-500/20 text-emerald-400'}`}>
                    {note.type === 'meeting_reply' ? 'Replied' : 'Handled'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const teacherTabs = [
    { id: 'courses', label: 'My Courses', icon: IconBook },
    { id: 'subscribers', label: 'Subscribers', icon: IconUsers },
    { id: 'comments', label: 'Comments', icon: IconMessage },
    { id: 'appointments', label: 'Appointments', icon: IconCalendar },
    { id: 'analytics', label: 'Analytics', icon: IconBarChart },
    { id: 'students', label: 'Students', icon: IconStar },
    { id: 'progress', label: 'Progress', icon: IconGraduationCap },
    { id: 'assignments', label: 'Assignments', icon: IconClipboard },
    { id: 'submissions', label: 'Submissions', icon: IconClipboard },
    { id: 'quizzes', label: 'Quizzes', icon: IconGraduationCap },
    { id: 'quiz-attempts', label: 'Quiz Attempts', icon: IconGraduationCap },
    { id: 'announcements', label: 'Announcements', icon: IconClipboard },
    { id: 'calendar', label: 'Calendar', icon: IconCalendar },
  ];

  return (
    <div className="min-h-screen w-full relative bg-gradient-to-br from-[#05060f] via-[#091124] to-[#0a152e] text-white">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[60%] h-[60%] rounded-full bg-[#5B72EE] opacity-[0.05] blur-[120px]" />
        <div className="absolute top-[40%] -right-[10%] w-[50%] h-[50%] rounded-full bg-[#00CBB8] opacity-[0.05] blur-[100px]" />
      </div>
      <div className="relative z-10 flex">
        <aside
          className={`flex flex-col border-r border-white/10 bg-[#0d1426]/85 backdrop-blur-xl transition-[width,transform] duration-300 ease-in-out
            fixed inset-y-0 left-0 z-50 w-64
            ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
            lg:static lg:z-auto lg:translate-x-0 ${navOpen ? 'lg:w-64' : 'lg:w-[84px]'}`}
        >
          <button
            type="button"
            onClick={() => {
              setNavOpen((v) => !v);
              setMobileOpen(false);
            }}
            title="Toggle sidebar"
            aria-label={navOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            className="flex items-center gap-3 p-5 w-full text-left hover:bg-white/5 transition-colors tap"
          >
            <img src={LOGO} alt="K-Hub" className="w-9 h-9 rounded-full ring-1 ring-white/15 shrink-0" />
            {navOpen && (
              <div className="min-w-0">
                <h2 className="text-lg font-bold font-Lexend leading-tight truncate text-white">Teacher Portal</h2>
                <p className="text-[10px] text-slate-300 uppercase tracking-widest font-Poppins">
                  {userData?.username || 'Teacher'}
                </p>
              </div>
            )}
          </button>
          <div className="flex-1 overflow-y-auto py-4">
            <nav className="space-y-1 px-3">
              {teacherTabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setTab(t.id);
                    setMobileOpen(false);
                  }}
                  title={!navOpen ? t.label : undefined}
                  className={`relative w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all ${
                    navOpen ? '' : 'justify-start'
                  } ${
                    tab === t.id
                      ? 'bg-[#00CBB8]/10 border border-[#00CBB8]/50 text-white font-medium'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <t.icon className="w-5 h-5 shrink-0" />
                  {navOpen && <span className="truncate">{t.label}</span>}
                  {t.id === 'appointments' && meetingRequests.length > 0 && (
                    navOpen ? (
                      <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-pink-500 to-red-500 text-white">
                        {meetingRequests.length}
                      </span>
                    ) : (
                      <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-gradient-to-r from-pink-500 to-red-500" />
                    )
                  )}
                </button>
              ))}
            </nav>
          </div>
          <div className={`p-4 border-t border-white/10 ${navOpen ? '' : 'flex flex-col items-center gap-3'}`}>
            {navOpen && (
              <div className="mb-3">
                <label className="block text-[10px] uppercase tracking-widest text-slate-400 mb-1 px-1">
                  Profile
                </label>
                <input
                  value={userData?.username || ''}
                  onChange={(e) => setUserData({ ...userData, username: e.target.value })}
                  placeholder="Username"
                  className="w-full px-3 py-2 bg-white/[0.05] border border-white/15 focus:border-[#00CBB8] rounded-lg text-white text-sm outline-none transition"
                />
                <button
                  onClick={saveProfile}
                  className="mt-2 w-full py-2 bg-gradient-to-r from-[#00F0D0] to-[#5B72EE] text-black font-bold rounded-lg text-sm hover:shadow-[0_0_15px_rgba(0,240,208,0.4)] transition"
                >
                  Save Profile
                </button>
              </div>
            )}
            <button
              onClick={() => setShowPwd(true)}
              title={!navOpen ? 'Change Password' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2 bg-white/[0.06] hover:bg-white/10 border border-white/15 rounded-lg text-sm transition-colors ${navOpen ? '' : 'justify-start'}`}
            >
              <IconSettings className="w-5 h-5 shrink-0" />
              {navOpen && <span>Change Password</span>}
            </button>
            <button
              onClick={handleLogout}
              title={!navOpen ? 'Logout' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2 bg-red-500/10 text-red-500 hover:bg-red-500/20 rounded-lg text-sm transition-colors ${navOpen ? 'mt-2' : 'mt-2 justify-start'}`}
            >
              <IconLogout className="w-5 h-5 shrink-0" />
              {navOpen && <span>Logout</span>}
            </button>
          </div>
        </aside>
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-12 py-8">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-12">
              <div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    aria-label="Open navigation"
                    className="tap shrink-0 flex items-center rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 lg:hidden"
                  >
                    <img src={LOGO} alt="K-Hub" className="w-7 h-7 rounded-full ring-1 ring-white/15" />
                  </button>
                  <h1 className="text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#7ef2d6] via-[#d6a5ff] to-[#8fd8ff]">
                    Teacher Portal
                  </h1>
                </div>
                <p className="text-slate-400 mt-2 text-lg">
                  Manage your assigned courses, engage with students, and track your performance.
                </p>
              </div>
              <div className="relative z-50 self-start lg:self-auto">
                {showPwd && (
                  <div
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
                    onClick={() => setShowPwd(false)}
                  >
                    <div
                      className="w-full max-w-md"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ChangePasswordForm />
                      <button
                        onClick={() => setShowPwd(false)}
                        className="mt-4 w-full py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm transition"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="min-h-[400px]">
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="w-12 h-12 border-4 border-[#00CBB8]/20 border-t-[#00CBB8] rounded-full animate-spin" />
                </div>
              ) : (
                <div className="animate-in fade-in duration-500">
                  {tab === 'courses' && renderCourses()}
                  {tab === 'subscribers' && renderSubscribers()}
                  {tab === 'comments' && renderComments()}
                  {tab === 'appointments' && renderAppointments()}
                  {tab === 'analytics' && <TeacherAnalytics user={userData} />}
                  {tab === 'students' && <StudentRoster user={userData} />}
                  {tab === 'progress' && <StudentProgress user={userData} />}
                  {tab === 'assignments' && <AssignmentBuilder user={userData} />}
                  {tab === 'submissions' && <AssignmentSubmissions user={userData} />}
                  {tab === 'quizzes' && <QuizBuilder user={userData} />}
                  {tab === 'quiz-attempts' && <QuizAttempt user={userData} />}
                  {tab === 'announcements' && <CourseAnnouncements user={userData} />}
                  {tab === 'calendar' && <TeachingCalendar user={userData} />}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Teacher() {
  return (
    <>
      <Navbar />
      <TeacherPortal />
      <Footer />
    </>
  );
}
