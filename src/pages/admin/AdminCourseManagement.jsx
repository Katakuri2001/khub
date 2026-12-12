import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authHeaders, getApiOrigin } from '../../api/request';
import { getStoredUser } from '../../utils/auth';
import {
  fetchCourses,
  createCourse,
  updateCourse,
  deleteCourse,
} from '../../api/coursesApi';
import { fetchCategories, createCategory } from '../../api/categoriesApi';
import ImageUploader from '../../components/common/ImageUploader';
import { IconBook, IconDatabase, IconPlus } from '../../components/Icons';

function EmptyCoursesPlaceholder() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-20 h-20 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center mb-6">
        <IconBook className="w-10 h-10 text-[#00CBB8]/50" />
      </div>
      <h3 className="text-xl font-Lexend font-bold text-white mb-3">
        No courses yet
      </h3>
      <p className="text-slate-400 text-sm max-w-xs mb-8 leading-relaxed">
        You haven&rsquo;t created any courses yet. Start by adding your first
        course from the admin dashboard, then it will appear on the public
        course catalog.
      </p>
      <Link
        to="/Course"
        className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#00F0D0] to-[#5B72EE] text-black font-semibold rounded-xl hover:from-[#00d9b9] hover:to-[#4a63e8] hover:shadow-[0_0_20px_rgba(0,240,208,0.3)] transition-all duration-300"
      >
        Browse Public Course Catalog
        <span className="text-[10px]">→</span>
      </Link>
    </div>
  );
}

function CourseRow({ course, onEdit, onDelete }) {
  const [coverFailed, setCoverFailed] = useState(false);
  return (
    <article
      className="group w-full min-w-0 rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-sm shadow-xl shadow-black/20 hover:border-[#00CBB8]/60 hover:shadow-[0_0_32px_rgba(0,240,208,0.15)] transition-all duration-400 ease-out overflow-hidden"
    >
      <div className="relative h-64 overflow-hidden bg-gradient-to-br from-[#101a3d] via-[#123c5c] to-[#06202b] group-hover:scale-[1.03] transition-transform duration-700">
        {course.cover && !coverFailed && (
          <img
            src={course.cover}
            alt=""
            onError={() => setCoverFailed(true)}
            className="h-full w-full object-cover group-hover:scale-110 transition-transform duration-1000"
          />
        )}
        {!course.cover && !coverFailed && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <IconBook className="w-12 h-12 text-white/30" />
          </div>
        )}
        {(coverFailed || !course.cover) && coverFailed && (
          <div className="absolute inset-0 flex items-center justify-center p-8">
            <span className="font-Lexend text-xl font-bold text-white">
              {course.title || 'Course preview'}
            </span>
          </div>
        )}
        <div className="absolute top-6 right-6 z-10 flex gap-2">
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
              course.published
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
            }`}
          >
            {course.published ? 'Published' : 'Draft'}
          </span>
        </div>
      </div>
      <div className="p-8">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h3 className="text-2xl font-Lexend font-bold text-white leading-tight truncate">
            {course.title || 'Untitled Course'}
          </h3>
          <div className="shrink-0">
            {course.price ? (
              <span className="text-xl font-bold text-[#00F0D0]">
                ${Number(course.price).toLocaleString()}
              </span>
            ) : (
              <span className="text-xl font-bold text-[#00CBB8]">Free</span>
            )}
          </div>
        </div>
        <p className="text-sm text-slate-400 leading-relaxed line-clamp-3 mb-7">
          {course.description || 'No description available.'}
        </p>
        <div className="flex flex-wrap items-center gap-3 text-sm mb-7">
          <span
            className={`px-3 py-1.5 rounded-full border font-medium ${
              course.published
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            }`}
          >
            {course.published ? 'Published' : 'Draft'}
          </span>
          {course.published && !Number(course.lessonCount) && !course.contentComingSoon && (
            <span className="px-3 py-1.5 rounded-full bg-white/[0.05] text-xs text-amber-200 border border-amber-500/30">
              No lessons
            </span>
          )}
          <div className="flex flex-col items-start gap-1 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1">
                <span>Created</span>
                <span>{course.createdAt ? new Date(course.createdAt).toLocaleDateString() : '—'}</span>
              </span>
              <span className="text-slate-600">•</span>
              <span className="flex items-center gap-1">
                <span>Updated</span>
                <span>{course.updatedAt ? new Date(course.updatedAt).toLocaleDateString() : '—'}</span>
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span>Content uploaded</span>
              <span>
                {course.lastContentUploaded
                  ? new Date(course.lastContentUploaded).toLocaleDateString()
                  : course.updatedAt
                    ? new Date(course.updatedAt).toLocaleDateString()
                    : '—'}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 pt-6 border-t border-white/5">
          <div className="min-w-0 flex items-center gap-2">
            <span className="text-slate-500 text-xs uppercase tracking-wider">
              by
            </span>
            <span className="text-base font-medium text-slate-200 truncate">
              {course.author_username || course.author || 'Instructor'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onEdit}
              aria-label="Edit course"
              className="min-h-[48px] px-5 py-2.5 rounded-xl border border-white/10 bg-white/5 text-white text-base font-medium hover:bg-white/10 hover:border-white/20 transition-all duration-200 active:scale-95"
            >
              Edit
            </button>
            <button
              onClick={onDelete}
              aria-label="Delete course"
              className="min-h-[48px] px-5 py-2.5 rounded-xl border border-transparent bg-white/[0.06] text-white text-base font-medium hover:bg-red-500/10 hover:border-red-500/20 hover:text-red-400 transition-all duration-200 active:scale-95"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function CourseList({ courses = [], onEdit, onDelete }) {
  if (!courses || courses.length === 0) {
    return <EmptyCoursesPlaceholder />;
  }
  return (
    <div className="grid grid-cols-1 gap-8">
      {courses.map((course) => (
        <CourseRow
          key={course.id}
          course={course}
          onEdit={() => onEdit(course)}
          onDelete={() => onDelete(course.id)}
        />
      ))}
    </div>
  );
}

async function fetchTeachers() {
  const res = await fetch(`${getApiOrigin()}/api/teachers`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch teachers');
  return res.json();
}

function CourseForm({ onCreate, editing, onUpdate, onCancel }) {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [form, setForm] = useState({
    title: '',
    description: '',
    categoryId: '',
    instructorId: '',
    price: '',
    discountPrice: '',
    durationHours: '',
    level: 'beginner',
    isFeatured: false,
    published: false,
    contentComingSoon: false,
    cover: '',
    learningOutcomes: '',
    prerequisites: '',
    targetLearner: '',
    accessDuration: '',
    refundTerms: '',
  });
  const [modules, setModules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryName, setCategoryName] = useState('');
  const [teachers, setTeachers] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (editing) {
      setForm({
        title: editing.title || '',
        description: editing.description || '',
        categoryId: editing.category_id || editing.categoryId || '',
        instructorId: editing.instructor_id || editing.instructorId || '',
        price: editing.price || '',
        discountPrice: editing.discount_price || editing.discountPrice || '',
        durationHours: editing.duration_hours || editing.durationHours || '',
        level: editing.level || 'beginner',
        isFeatured: editing.is_featured || editing.isFeatured || false,
        published: editing.status === 'published' || editing.published || false,
        contentComingSoon: Boolean(editing.contentComingSoon || editing.content_coming_soon),
        cover: editing.cover || '',
        learningOutcomes: editing.learningOutcomes || editing.learning_outcomes || '',
        prerequisites: editing.prerequisites || '',
        targetLearner: editing.targetLearner || editing.target_learner || '',
        accessDuration: editing.accessDuration || editing.access_duration || '',
        refundTerms: editing.refundTerms || editing.refund_terms || '',
      });
      const category =
        editing.category_name ||
        editing.categoryName ||
        (editing.category && editing.category.name) ||
        '';
      setCategoryName(category || '');
    } else setCategoryName('');
  }, [editing]);

  useEffect(() => {
    loadCategories();
    loadTeachers();
  }, []);

  const loadCategories = async () => {
    try {
      const data = await fetchCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch {
      setCategories([]);
    }
  };

  const loadTeachers = async () => {
    try {
      const data = await fetchTeachers();
      const list = Array.isArray(data)
        ? data
        : data && Array.isArray(data.results)
          ? data.results
          : [];
      setTeachers(list);
    } catch {
      setTeachers([]);
    }
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const addModule = () => {
    const newModule = { title: '', description: '', isFree: false, videos: [] };
    setModules([...modules, newModule]);
  };

  const updateModule = (index, field, value) => {
    const next = [...modules];
    next[index] = { ...next[index], [field]: value };
    setModules(next);
  };

  const removeModule = (index) => {
    setModules(modules.filter((mod, i) => i !== index));
  };

  const addVideo = (moduleIndex) => {
    const next = [...modules];
    next[moduleIndex].videos || (next[moduleIndex].videos = []);
    next[moduleIndex].videos.push({ title: '', videoFile: null, duration: 0 });
    setModules(next);
  };

  const updateVideo = (moduleIndex, videoIndex, field, value) => {
    const next = [...modules];
    next[moduleIndex].videos[videoIndex] = {
      ...next[moduleIndex].videos[videoIndex],
      [field]: value,
    };
    setModules(next);
  };

  const removeVideo = (moduleIndex, videoIndex) => {
    const next = [...modules];
    next[moduleIndex].videos = next[moduleIndex].videos.filter((video, i) => i !== videoIndex);
    setModules(next);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const instructorId = form.instructorId || null;
      const name = categoryName.trim();
      if (!name) {
        setError('Please select a category or enter a new category name.');
        setSubmitting(false);
        return;
      }
      let categoryId = form.categoryId || null;
      let resolvedName = name;
      const existing = categories.find(
        (category) => String(category.name).toLowerCase() === name.toLowerCase(),
      );
      if (existing) {
        categoryId = existing.id;
        resolvedName = existing.name;
      } else {
        const created = await createCategory(name);
        categoryId = created.id;
        resolvedName = created.name || name;
        setCategories((prev) =>
          [...prev.filter((category) => category.id !== created.id), created].sort((a, b) =>
            String(a.name).localeCompare(String(b.name)),
          ),
        );
      }
      const payload = {
        ...form,
        categoryId,
        categoryName: resolvedName,
        price: parseFloat(form.price) || 0,
        discountPrice: form.discountPrice !== '' ? parseFloat(form.discountPrice) : null,
        durationHours: parseInt(form.durationHours) || 0,
        instructorId,
        status: form.published ? 'published' : 'draft',
        cover: form.cover || null,
      };
      if (editing && onUpdate) {
        await onUpdate(editing.id, payload);
        setSuccess('Course updated successfully!');
      } else if (onCreate) {
        await onCreate(payload);
        setSuccess('Course created successfully!');
      } else {
        const created = await createCourse(payload);
        window.dispatchEvent(new CustomEvent('khub:courseCreated', { detail: created }));
        setSuccess('Course created successfully!');
        setTimeout(() => navigate('/admin'), 2000);
      }
      if (!editing) {
        setForm({
          title: '',
          description: '',
          categoryId: '',
          instructorId: '',
          price: '',
          discountPrice: '',
          durationHours: '',
          level: 'beginner',
          isFeatured: false,
          published: false,
          contentComingSoon: false,
          learningOutcomes: '',
          prerequisites: '',
          targetLearner: '',
          accessDuration: '',
          refundTerms: '',
        });
        setCategoryName('');
        setModules([]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const hasCallbacks = !!(onCreate || onUpdate || onCancel);
  const isAdmin = user
    ? !!(
        user.isAdmin ||
        (typeof user.role === 'string' &&
          (user.role.toLowerCase() === 'admin' || user.role.toLowerCase() === 'subadmin')) ||
        (Array.isArray(user.roles) &&
          user.roles.some((role) =>
            ['admin', 'subadmin'].includes(String(role).toLowerCase()),
          ))
      )
    : false;

  if (!hasCallbacks && !isAdmin) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-8">
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-6 rounded-lg max-w-md">
          <h2 className="text-xl font-bold mb-4">Access Denied</h2>
          <p className="mb-2">You need admin privileges to create courses.</p>
        </div>
      </div>
    );
  }

  const formContent = (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-red-900/30 border border-red-700/30 text-red-200 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-emerald-900/20 border border-emerald-700/20 text-emerald-200 px-4 py-3 rounded-lg">
          {success}
        </div>
      )}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-100 mb-4">Basic Information</h2>
        <ImageUploader
          label="Course Cover Image"
          value={form.cover}
          onChange={(ref) => setForm((prev) => ({ ...prev, cover: ref }))}
          onRemove={() => setForm((prev) => ({ ...prev, cover: '' }))}
        />
        <div>
          <label className="block text-sm font-medium text-cyan-200 mb-2">Course Title *</label>
          <input
            type="text"
            name="title"
            value={form.title}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 bg-transparent border border-white/10 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-400 text-white placeholder-white/50"
            placeholder="Enter course title"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-cyan-200 mb-2">Description *</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            required
            rows={4}
            className="w-full px-3 py-2 bg-transparent border border-white/10 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-400 text-white placeholder-white/50"
            placeholder="Describe your course"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-cyan-200 mb-2">
              Category / Tag Name *
            </label>
            <p className="text-xs text-gray-500 mb-2">
              Pick an existing tag or type a new one (e.g., Blockchain).
            </p>
            <input
              type="text"
              name="categoryQuery"
              list="course-category-options"
              value={categoryName}
              onChange={(event) => {
                const value = event.target.value;
                setCategoryName(value);
                const match = categories.find(
                  (category) =>
                    String(category.name).toLowerCase() === value.trim().toLowerCase(),
                );
                setForm((prev) => ({ ...prev, categoryId: match ? String(match.id) : '' }));
              }}
              required
              className="w-full px-3 py-2 khub-input"
              placeholder="e.g. Web Development, Blockchain..."
            />
            <datalist id="course-category-options">
              {categories.map((category) => (
                <option key={category.id} value={category.name} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-sm font-medium text-cyan-200 mb-2">Assign Teacher</label>
            <select
              name="instructorId"
              value={form.instructorId}
              onChange={handleChange}
              className="w-full px-3 py-2 khub-input"
              style={{ appearance: 'menulist' }}
            >
              <option value="">Admin (Myself)</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.name} ({teacher.email || 'Teacher'})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="course-learning-outcomes" className="block text-sm font-medium text-cyan-200 mb-2">
              Learning outcomes (optional)
            </label>
            <textarea
              id="course-learning-outcomes"
              name="learningOutcomes"
              value={form.learningOutcomes}
              onChange={handleChange}
              maxLength={4000}
              rows={4}
              className="w-full px-3 py-2 khub-input"
              placeholder="List what learners will be able to do after the course."
            />
          </div>
          <div>
            <label htmlFor="course-prerequisites" className="block text-sm font-medium text-cyan-200 mb-2">
              Prerequisites (optional)
            </label>
            <textarea
              id="course-prerequisites"
              name="prerequisites"
              value={form.prerequisites}
              onChange={handleChange}
              maxLength={2000}
              rows={4}
              className="w-full px-3 py-2 khub-input"
              placeholder="Describe prior knowledge or software learners need."
            />
          </div>
          <div>
            <label htmlFor="course-target-learner" className="block text-sm font-medium text-cyan-200 mb-2">
              Who this course is for (optional)
            </label>
            <textarea
              id="course-target-learner"
              name="targetLearner"
              value={form.targetLearner}
              onChange={handleChange}
              maxLength={2000}
              rows={4}
              className="w-full px-3 py-2 khub-input"
              placeholder="Describe the intended learner."
            />
          </div>
          <div>
            <label htmlFor="course-access-duration" className="block text-sm font-medium text-cyan-200 mb-2">
              Access duration (optional)
            </label>
            <input
              id="course-access-duration"
              name="accessDuration"
              value={form.accessDuration}
              onChange={handleChange}
              maxLength={500}
              className="w-full px-3 py-2 khub-input"
              placeholder="For example: 12 months from enrollment"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="course-refund-terms" className="block text-sm font-medium text-cyan-200 mb-2">
              Refund terms (optional)
            </label>
            <textarea
              id="course-refund-terms"
              name="refundTerms"
              value={form.refundTerms}
              onChange={handleChange}
              maxLength={2000}
              rows={3}
              className="w-full px-3 py-2 khub-input"
              placeholder="Enter only the refund terms approved for this course."
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-cyan-200 mb-2">Price ($) *</label>
            <input
              type="number"
              name="price"
              value={form.price}
              onChange={handleChange}
              required
              step="0.01"
              min="0"
              className="w-full px-3 py-2 bg-transparent border border-white/10 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-400 text-white placeholder-white/50"
              placeholder="49.99"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-cyan-200 mb-2">
              Discount Price ($)
            </label>
            <input
              type="number"
              name="discountPrice"
              value={form.discountPrice}
              onChange={handleChange}
              step="0.01"
              min="0"
              className="w-full px-3 py-2 bg-transparent border border-white/10 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-400 text-white placeholder-white/50"
              placeholder="29.99"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-cyan-200 mb-2">
              Duration (hours)
            </label>
            <input
              type="number"
              name="durationHours"
              value={form.durationHours}
              onChange={handleChange}
              min="1"
              className="w-full px-3 py-2 bg-transparent border border-white/10 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-400 text-white placeholder-white/50"
              placeholder="10"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-cyan-200 mb-2">Level</label>
            <select
              name="level"
              value={form.level}
              onChange={handleChange}
              className="w-full px-3 py-2 khub-input"
              style={{ appearance: 'menulist' }}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              name="isFeatured"
              checked={form.isFeatured}
              onChange={handleChange}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <span className="text-sm text-cyan-200">Featured Course</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              name="published"
              checked={form.published}
              onChange={handleChange}
              className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
            />
            <span className="text-sm text-cyan-200">Published</span>
          </label>
          {isAdmin && (
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                name="contentComingSoon"
                checked={form.contentComingSoon}
                onChange={handleChange}
                className="h-4 w-4 rounded border-gray-300 text-cyan-600 focus:ring-cyan-500"
              />
              <span className="text-sm text-cyan-200">Content is coming soon</span>
            </label>
          )}
        </div>
      </div>
      <div className="mt-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-gray-100">Course Modules</h2>
          <button
            type="button"
            onClick={addModule}
            className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-md hover:from-cyan-500 hover:to-blue-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 text-sm font-medium transition"
          >
            + Add Module
          </button>
        </div>
        {modules.length === 0 && (
          <div className="text-center py-6 border border-dashed border-white/10 rounded-xl">
            <p className="text-gray-500 text-sm">
              No modules yet. Click &quot;Add Module&quot; to start building your course content.
            </p>
          </div>
        )}
        {modules.map((mod, moduleIndex) => (
          <div key={moduleIndex} className="border border-white/10 rounded-xl p-4 mb-4 space-y-4 bg-white/3">
            <div className="flex justify-between items-start gap-3">
              <input
                type="text"
                placeholder="Module Title"
                value={mod.title}
                onChange={(event) => updateModule(moduleIndex, 'title', event.target.value)}
                className="flex-1 px-3 py-2 bg-transparent border border-white/10 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-400 text-white placeholder-white/40"
              />
              <div className="flex items-center gap-3 shrink-0">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mod.isFree}
                    onChange={(event) => updateModule(moduleIndex, 'isFree', event.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <span className="text-sm text-cyan-200">Free</span>
                </label>
                <button
                  type="button"
                  onClick={() => removeModule(moduleIndex)}
                  className="px-3 py-1 bg-red-600/80 text-white rounded-md hover:bg-red-500 text-sm transition"
                >
                  Remove
                </button>
              </div>
            </div>
            <textarea
              placeholder="Module Description"
              value={mod.description}
              onChange={(event) => updateModule(moduleIndex, 'description', event.target.value)}
              rows={2}
              className="w-full px-3 py-2 bg-transparent border border-white/10 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-400 text-white placeholder-white/40"
            />
            <div className="mt-3">
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-sm font-medium text-slate-300">Video Lessons</h4>
                <button
                  type="button"
                  onClick={() => addVideo(moduleIndex)}
                  className="px-3 py-1 bg-emerald-600/80 text-white rounded-md hover:bg-emerald-500 text-sm transition"
                >
                  + Add Video
                </button>
              </div>
              {(mod.videos || []).map((video, videoIndex) => (
                <div
                  key={videoIndex}
                  className="border border-white/10 rounded-lg p-3 mb-2 space-y-2 bg-white/2"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Video Title"
                      value={video.title}
                      onChange={(event) =>
                        updateVideo(moduleIndex, videoIndex, 'title', event.target.value)
                      }
                      className="px-3 py-2 bg-transparent border border-white/10 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-400 text-white placeholder-white/40"
                    />
                    <input
                      type="file"
                      onChange={(event) =>
                        updateVideo(moduleIndex, videoIndex, 'videoFile', event.target.files[0])
                      }
                      accept="video/*"
                      className="px-3 py-2 bg-transparent border border-white/10 rounded-md text-white/60 text-sm file:bg-white/10 file:text-white file:border-0 file:rounded file:px-3 file:py-1 file:mr-3 file:cursor-pointer"
                    />
                  </div>
                  {video.videoUrl && (
                    <div className="bg-emerald-900/20 border border-emerald-700/20 p-2 rounded">
                      <p className="text-sm text-emerald-300">✓ Video uploaded: {video.title}</p>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeVideo(moduleIndex, videoIndex)}
                    className="px-3 py-1 bg-red-600/60 text-red-200 rounded-md hover:bg-red-500 text-xs transition"
                  >
                    Remove Video
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 border border-white/10 text-slate-300 rounded-lg hover:bg-white/5 transition text-sm"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 bg-gradient-to-r from-[#00F0D0] to-[#5B72EE] text-black font-semibold rounded-lg hover:shadow-lg hover:shadow-cyan-500/20 focus:outline-none focus:ring-2 focus:ring-cyan-400 disabled:opacity-50 transition text-sm"
        >
          {submitting
            ? editing
              ? 'Updating...'
              : 'Creating...'
            : editing
              ? 'Update Course'
              : 'Create Course'}
        </button>
      </div>
    </form>
  );

  if (hasCallbacks) return formContent;
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-br from-[#090712]/60 via-[#071025]/40 to-[#0b0712]/70 shadow-2xl rounded-2xl overflow-hidden backdrop-blur-md border border-white/10">
          <div className="px-6 py-6 bg-gradient-to-r from-[#0ea5a3]/20 via-[#7c3aed]/20 to-[#00CBB8]/10 border-b border-white/10">
            <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-[#7ef2d6] via-[#d6a5ff] to-[#8fd8ff]">
              Create New Course
            </h1>
            <p className="text-[#475069]/70 mt-1">
              Design modern, futuristic learning experiences
            </p>
          </div>
          <div className="p-6">{formContent}</div>
        </div>
      </div>
    </div>
  );
}

function AdminCourseManagement() {
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priceFilter, setPriceFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');

  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      course.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      course.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'published' && course.published) ||
      (statusFilter === 'draft' && !course.published);
    const matchesCategory =
      categoryFilter === 'all' || course.categoryId === categoryFilter;
    const matchesPrice =
      priceFilter === 'all' ||
      (priceFilter === 'free' && !course.price) ||
      (priceFilter === 'paid' && course.price);
    const matchesLevel =
      levelFilter === 'all' || course.level === levelFilter;
    return matchesSearch && matchesStatus && matchesCategory && matchesPrice && matchesLevel;
  });

  const totalPages = Math.ceil(filteredCourses.length / pageSize);
  const paginatedCourses = filteredCourses.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  function loadCourses() {
    setLoading(true);
    fetchCourses()
      .then((data) => {
        const list = Array.isArray(data)
          ? data
          : data && Array.isArray(data.results)
            ? data.results
            : [];
        setCourses(list);
      })
      .catch((err) => {
        console.error('Failed to load courses:', err);
        setCourses([]);
      })
      .finally(() => setLoading(false));
  }

  async function loadCategories() {
    try {
      const data = await fetchCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch {
      setCategories([]);
    }
  }

  useEffect(() => {
    loadCourses();
    loadCategories();
  }, []);

  useEffect(() => {
    const refresh = () => loadCourses();
    window.addEventListener('khub:courseCreated', refresh);
    return () => window.removeEventListener('khub:courseCreated', refresh);
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, categoryFilter, priceFilter, levelFilter]);

  const handleCreate = (payload) =>
    createCourse(payload)
      .then((course) => {
        window.dispatchEvent(new CustomEvent('khub:courseCreated', { detail: course }));
        loadCourses();
        setShowForm(false);
      })
      .catch((err) => {
        console.error('Failed to create course:', err);
        throw err;
      });

  const handleUpdate = (id, payload) =>
    updateCourse(id, payload)
      .then(() => {
        loadCourses();
        setEditing(null);
        setShowForm(false);
      })
      .catch((err) => {
        console.error('Failed to update course:', err);
        throw err;
      });

  const handleDelete = (id) => {
    window.confirm('Are you sure you want to delete this course?') &&
      deleteCourse(id)
        .then(() => loadCourses())
        .catch((err) => {
          console.error('Failed to delete course:', err);
        });
  };

  const handleEdit = (course) => {
    setEditing(course);
    setShowForm(true);
  };

  const handleCancel = () => {
    setEditing(null);
    setShowForm(false);
  };

  return (
    <div className="min-h-screen w-full text-white bg-gradient-to-br from-[#030417] via-[#061032] to-[#081225]">
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 opacity-20 blur-3xl pointer-events-none bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#00e6d0] via-transparent to-[#6b6bff]" />
        <div className="container mx-auto px-6 lg:px-12 pt-24 pb-12">
          <div className="text-center mb-12">
            <div className="flex justify-center mb-4">
              <div className="p-4 rounded-full bg-gradient-to-br from-[#5B72EE] to-[#00CBB8]">
                <IconBook className="text-white text-3xl" />
              </div>
            </div>
            <h1 className="font-Lexend text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#7ef2d6] via-[#d6a5ff] to-[#8fd8ff] mb-4">
              Course Management
            </h1>
            <p className="text-lg text-slate-300 max-w-2xl mx-auto">
              Manage courses, review content readiness, and control what is visible in the public catalog.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="p-6 rounded-xl bg-white/[0.05] border border-white/10 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-white">{courses.length}</h3>
                  <p className="text-sm text-slate-400">Total Courses</p>
                </div>
                <div className="p-3 rounded-full bg-gradient-to-br from-[#5B72EE] to-[#00CBB8]">
                  <IconBook className="text-white text-xl" />
                </div>
              </div>
            </div>
            <div className="p-6 rounded-xl bg-white/[0.05] border border-white/10 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-white">
                    {courses.filter((course) => course.is_featured).length}
                  </h3>
                  <p className="text-sm text-slate-400">Featured Courses</p>
                </div>
                <div className="p-3 rounded-full bg-gradient-to-br from-[#00CBB8] to-[#29B9E7]">
                  <IconDatabase className="text-white text-xl" />
                </div>
              </div>
            </div>
            <div className="p-6 rounded-xl bg-white/[0.05] border border-white/10 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-white">{loading ? '...' : 'Active'}</h3>
                  <p className="text-sm text-slate-400">System Status</p>
                </div>
                <div className="p-3 rounded-full bg-gradient-to-br from-[#29B9E7] to-[#5B72EE]">
                  <IconPlus className="text-white text-xl" />
                </div>
              </div>
            </div>
          </div>
          <div className="sticky top-[64px] lg:top-[76px] z-30 -mx-6 lg:-mx-12 mb-6 px-6 lg:px-12 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-b-2xl border-b border-white/10 bg-[#0a1024]/80 backdrop-blur-xl shadow-lg shadow-black/20">
            <h2 className="font-Lexend text-lg font-bold text-white">Course Manager</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowForm(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-full bg-gradient-to-r from-[#00CBB8] to-[#29B9E7] text-[#06202b] font-semibold shadow-md hover:shadow-lg transform hover:scale-[1.03] transition"
              >
                <IconPlus className="w-3.5 h-3.5" />
                Create New Course
              </button>
            </div>
          </div>
          <div className="mb-6 px-6 lg:px-12">
            <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start sm:gap-4 md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex flex-1 sm:flex-none sm:w-64 gap-2">
                <input
                  type="text"
                  placeholder="Search courses…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#00CBB8] backdrop-blur-sm"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#00CBB8] backdrop-blur-sm"
                >
                  <option value="all">All Status</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
                <select
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#00CBB8] backdrop-blur-sm"
                >
                  <option value="all">All Levels</option>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
                <select
                  value={priceFilter}
                  onChange={(e) => setPriceFilter(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#00CBB8] backdrop-blur-sm"
                >
                  <option value="all">All Prices</option>
                  <option value="free">Free</option>
                  <option value="paid">Paid</option>
                </select>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#00CBB8] backdrop-blur-sm"
                >
                  <option value="all">All Categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setCategoryFilter('all');
                    setPriceFilter('all');
                    setLevelFilter('all');
                    setCurrentPage(1);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-white text-sm font-medium hover:bg-white/[0.08] transition-all active:scale-95"
                >
                  Reset
                </button>
              </div>
            </div>
            {filteredCourses.length === 0 && courses.length > 0 && (
              <div className="mt-4 text-center py-8 text-slate-400">
                No courses match your filters.
              </div>
            )}
          </div>
          {showForm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-gradient-to-br from-[#030417] via-[#061032] to-[#081225] rounded-2xl border border-white/10 shadow-2xl">
                <div className="p-6">
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold text-white">
                      {editing ? 'Edit Course' : 'Create New Course'}
                    </h2>
                    <button onClick={handleCancel} className="text-slate-400 hover:text-white transition">
                      ✕
                    </button>
                  </div>
                  <CourseForm
                    onCreate={handleCreate}
                    editing={editing}
                    onUpdate={handleUpdate}
                    onCancel={handleCancel}
                  />
                </div>
              </div>
            </div>
          )}
          <div className="rounded-2xl overflow-hidden bg-white/3 p-6 backdrop-blur-sm">
            <h2 className="text-xl font-semibold text-white mb-6">All Courses</h2>
            {loading ? (
              <div className="text-center py-12">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-white" />
                <p className="mt-4 text-slate-400">Loading courses...</p>
              </div>
            ) : courses.length === 0 ? (
              <div className="text-center py-12">
                <IconBook className="text-4xl text-gray-500 mx-auto mb-4" />
                <p className="text-slate-400 mb-4">No courses found. Create your first course!</p>
                <button
                  onClick={() => setShowForm(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-[#00F0D0] to-[#5B72EE] text-black font-semibold"
                >
                  <IconPlus />
                  Create Course
                </button>
              </div>
            ) : (
              <CourseList
                courses={paginatedCourses}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            )}
            {filteredCourses.length > 0 && (
              <div className="mt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="text-sm text-slate-400">
                  Showing{' '}
                  <span className="text-white font-semibold">
                    {Math.min((currentPage - 1) * pageSize + 1, filteredCourses.length)}
                  </span>{' - '}
                  <span className="text-white font-semibold">
                    {Math.min(currentPage * pageSize, filteredCourses.length)}
                  </span>{' of '}
                  <span className="text-white font-semibold">{filteredCourses.length}</span>{' '}
                  courses
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Per page:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="bg-white/[0.05] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00CBB8]"
                  >
                    <option value={5}>5 per page</option>
                    <option value={8}>8 per page</option>
                    <option value={15}>15 per page</option>
                  </select>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() =>
                      setCurrentPage((p) => Math.max(p - 1, 1))
                    }
                    disabled={currentPage === 1}
                    className="px-4 py-2 rounded-lg border border-white/10 bg-white/5 text-white text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white/10 transition-all active:scale-95"
                  >
                    Prev
                  </button>
                  <span className="text-xs text-slate-400">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() =>
                      setCurrentPage((p) => Math.min(p + 1, totalPages))
                    }
                    disabled={currentPage === totalPages}
                    className="px-4 py-2 rounded-lg border border-white/10 bg-white/5 text-white text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white/10 transition-all active:scale-95"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminCourseManagement;
