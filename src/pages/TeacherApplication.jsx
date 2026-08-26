import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getApiBase, fetchWithTimeout, authHeaders, uploadFile } from '../api/request';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

async function submitTeacherApplication(payload) {
  const res = await fetchWithTimeout(`${getApiBase()}/notifications`, {
    method: 'POST',
    headers: authHeaders(true),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to create notification' }));
    throw new Error(data.message || 'Failed to create notification');
  }
  return res.json();
}

const inputClass =
  'khub-input text-[#2F327D] placeholder-gray-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 transition-all duration-300';

export default function TeacherApplication() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: '',
    name: '',
    profession: '',
    years: '',
    job: '',
    university: '',
    phone: '',
    social: '',
    country: '',
    other: '',
    classes: [],
    cv: false,
    cvFile: null,
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === 'checkbox' && name === 'classes') {
      const option = value;
      setForm((prev) => ({
        ...prev,
        classes: prev.classes.includes(option)
          ? prev.classes.filter((item) => item !== option)
          : [...prev.classes, option],
      }));
      return;
    }
    if (type === 'checkbox') {
      setForm((prev) => ({ ...prev, [name]: checked }));
      setErrors((prev) => ({ ...prev, [name]: '' }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleCvFile = (e) => {
    const file = e.target.files && e.target.files[0];
    setForm((prev) => ({ ...prev, cvFile: file, cv: !!file }));
    setErrors((prev) => ({ ...prev, cvFile: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.name || form.name.trim().length < 2) next.name = 'Please enter your full name';
    if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      next.email = 'Please enter a valid email';
    if (!form.profession || form.profession.trim().length < 2)
      next.profession = 'Please enter your profession';
    if (!form.years || !/^\d+$/.test(form.years)) next.years = 'Enter years as a number';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setSubmitError('');
    (async () => {
      try {
        let uploaded = null;
        if (form.cvFile) uploaded = await uploadFile(form.cvFile);
        const applicationData = {
          email: form.email,
          name: form.name,
          profession: form.profession,
          years_experience: parseInt(form.years) || 0,
          current_job: form.job,
          university: form.university,
          phone: form.phone,
          country: form.country,
          social_media: form.social,
          other_platforms: form.other,
          class_types: JSON.stringify(form.classes),
          has_cv: form.cv ? 1 : 0,
          cv_url: uploaded?.url || null,
          status: 'pending',
        };
        const note = {
          type: 'teacher_application',
          title: 'New teacher application',
          message:
            `Name: ${form.name} | Profession: ${form.profession} | Email: ${form.email} | Phone: ${form.phone}` +
            (uploaded && uploaded.url ? ` | CV: ${uploaded.url}` : ''),
          from: form.email || form.name || 'anonymous',
          application_data: JSON.stringify(applicationData),
          application_type: 'teacher_application',
        };
        await submitTeacherApplication(note);
        alert(
          'Application submitted successfully! We will review your application and get back to you soon.',
        );
        navigate('/');
      } catch (err) {
        console.error('submission error', err);
        setSubmitError(err.message || 'Submission failed');
      } finally {
        setSubmitting(false);
      }
    })();
  };

  return (
    <div className="min-h-screen bg-animated text-[#2F327D]">
      <Navbar />
      <main className="flex-1 w-full max-w-4xl mx-auto py-12 px-4">
        <div className="bg-white border border-[#2F327D]/10 shadow-[var(--khub-shadow-lg)] rounded-3xl p-8">
          <div className="flex items-center gap-3 mb-8">
            <button
              onClick={() => navigate('/')}
              aria-label="Back to home"
              className="text-[#00CBB8] text-2xl hover:text-[#00CBB8] transition-colors"
            >
              ←
            </button>
            <h3 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
              Teacher Application Form
            </h3>
          </div>
          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-black/30 rounded-2xl p-6 border border-cyan-500/10">
                <h4 className="text-lg font-semibold text-[#00CBB8] mb-6">Personal Information</h4>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#696984] mb-2">Email</label>
                    <input
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="your.email@example.com"
                    />
                    {errors.email && <p className="text-red-400 text-sm mt-1">{errors.email}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#696984] mb-2">Full Name</label>
                    <input
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="John Doe"
                    />
                    {errors.name && <p className="text-red-400 text-sm mt-1">{errors.name}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-[#696984] mb-2">Phone</label>
                      <input
                        name="phone"
                        value={form.phone}
                        onChange={handleChange}
                        className={inputClass}
                        placeholder="+1234567890"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[#696984] mb-2">Country</label>
                      <input
                        name="country"
                        value={form.country}
                        onChange={handleChange}
                        className={inputClass}
                        placeholder="United States"
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-black/30 rounded-2xl p-6 border border-cyan-500/10">
                <h4 className="text-lg font-semibold text-[#00CBB8] mb-6">
                  Professional Information
                </h4>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#696984] mb-2">
                      Field of Profession
                    </label>
                    <input
                      name="profession"
                      value={form.profession}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="e.g., Software Engineering"
                    />
                    {errors.profession && (
                      <p className="text-red-400 text-sm mt-1">{errors.profession}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-[#696984] mb-2">
                        Years of Experience
                      </label>
                      <input
                        name="years"
                        value={form.years}
                        onChange={handleChange}
                        className={inputClass}
                        placeholder="e.g., 3"
                      />
                      {errors.years && <p className="text-red-400 text-sm mt-1">{errors.years}</p>}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[#696984] mb-2">
                        Current Job/Title
                      </label>
                      <input
                        name="job"
                        value={form.job}
                        onChange={handleChange}
                        className={inputClass}
                        placeholder="Senior Developer"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#696984] mb-2">
                      University / Major
                    </label>
                    <input
                      name="university"
                      value={form.university}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="MIT, Computer Science"
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-black/30 rounded-2xl p-6 border border-cyan-500/10">
              <h4 className="text-lg font-semibold text-[#00CBB8] mb-6">Additional Information</h4>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#696984] mb-2">
                    Social Media
                  </label>
                  <input
                    name="social"
                    value={form.social}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="@username or profile URL"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#696984] mb-2">
                    Other Platforms
                  </label>
                  <textarea
                    name="other"
                    value={form.other}
                    onChange={handleChange}
                    className={`${inputClass} resize-none`}
                    rows={3}
                    placeholder="Tell us about other platforms you teach on..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#696984] mb-3">
                    Preferred Class Types
                  </label>
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name="classes"
                        value="zoom"
                        onChange={handleChange}
                        className="w-4 h-4 rounded border-[#2F327D]/25 text-[#00CBB8] focus:ring-[#00CBB8]/30 accent-[#00CBB8]"
                      />
                      <span className="text-[#696984]">Zoom class</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name="classes"
                        value="video"
                        onChange={handleChange}
                        className="w-4 h-4 rounded border-[#2F327D]/25 text-[#00CBB8] focus:ring-[#00CBB8]/30 accent-[#00CBB8]"
                      />
                      <span className="text-[#696984]">Video class</span>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#696984] mb-3">
                    <input
                      type="checkbox"
                      name="cv"
                      checked={form.cv}
                      onChange={handleChange}
                      className="w-4 h-4 rounded border-[#2F327D]/25 text-[#00CBB8] focus:ring-[#00CBB8]/30 accent-[#00CBB8]"
                    />
                    Has CV/Portfolio
                  </label>
                  {form.cv && (
                    <div>
                      <label className="block text-sm text-[#696984]/90 mb-2">Upload CV (PDF/DOC)</label>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        onChange={handleCvFile}
                        className="block w-full text-sm text-[#696984]/90 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:bg-gradient-to-r file:from-cyan-500 file:to-blue-500 file:text-white file:cursor-pointer hover:file:from-cyan-600 hover:file:to-blue-600 transition-all duration-300"
                      />
                      {form.cvFile && (
                        <p className="text-[#00CBB8] text-sm mt-2">Selected: {form.cvFile.name}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-col items-end">
              {submitError && <div className="text-red-400 text-sm mb-4">{submitError}</div>}
              <button
                type="submit"
                disabled={submitting}
                className="px-8 py-4 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-semibold rounded-2xl hover:from-cyan-600 hover:to-blue-600 transition-all duration-300 shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
              >
                {submitting ? (
                  <span className="flex items-center">
                    <svg
                      className="animate-spin -ml-1 mr-3 h-5 w-5 text-[#2F327D]"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    Submitting...
                  </span>
                ) : (
                  'Submit Application'
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
      <Footer />
    </div>
  );
}