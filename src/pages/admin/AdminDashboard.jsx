import { useState, useEffect } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import {
  fetchNews,
  createNews,
  deleteNews,
} from "../../api/newsApi";
import {
  fetchSubscriptions,
  updateSubscription,
  rejectSubscription,
} from "../../api/subscriptionsApi";
import { fetchStats } from "../../api/statsApi";
import { fetchCourses } from "../../api/coursesApi";
import {
  getPaymentQr,
  setPaymentQr,
  getSetting,
  setSetting,
} from "../../api/settingsApi";
import { uploadFile } from "../../api/request";
import { getStoredUser } from "../../utils/auth";
import { useAuth } from "../../hooks/useAuth";
import { IconPlus, IconSave, IconTrash, IconBarChart, IconBook, IconUsers, IconStar, IconSettings, IconUpload, IconBell, IconLogout, IconGraduationCap } from "../../components/Icons";
import BackButton from "../../components/common/BackButton";

const LOGO = "/assets/Group%20111-DBo5oW6Z.png";
import TeacherApplications from "./AdminNotifications";
import CourseManagement from "./AdminCourseManagement";
import CourseVideosManager from "./CourseVideosManager";
import SystemAccountsManager from "./SystemAccountsManager";
import FaqManager from "./FaqManager";
import CourseBundlesManager from "./AdminSubscriptions";
import UploadManager from "./UploadManager";
import AdminReviews from "./AdminReviews";
import AdminSupport from "./AdminSupport";
import ChangePasswordForm from "../../components/common/ChangePasswordForm";

function NewsSection() {
  const [news, setNews] = useState([]),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [publishing, setPublishing] = useState(false),
    [error, setError] = useState(""),
    storedUser = getStoredUser();
  async function loadNews() {
    try {
      const data = await fetchNews();
      setNews(data || []);
    } catch (err) {
      console.error("Failed to load news", err);
    }
  }
  useEffect(() => {
    loadNews();
  }, []);
  async function handleSubmit(e) {
    if ((e.preventDefault(), setError(""), !title.trim() || !body.trim()))
      return setError("Title and body required");
    setPublishing(true);
    try {
      const payload = { title: title.trim(), body: body.trim() };
      await createNews(payload);
      setTitle("");
      setBody("");
      await loadNews();
    } catch (err) {
      setError(err.message || "Failed");
    } finally {
      setPublishing(false);
    }
  }
  async function handleDelete(id) {
    if (confirm("Delete this news item?"))
      try {
        await deleteNews(id);
        loadNews();
      } catch (err) {
        alert("Delete failed: " + (err.message || err));
      }
  }
  const canDelete = storedUser && (storedUser.role === "admin" || storedUser.isAdmin);
  return (
    <div className="bg-white/[0.05] border border-white/10 rounded-2xl p-4">
      <h3 className="text-lg font-semibold text-white mb-3">
        News & Announcements
      </h3>
      <form onSubmit={handleSubmit} className="space-y-3 mb-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Headline"
          className="w-full px-3 py-2 rounded bg-white/6 text-white"
        />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Message"
          className="w-full px-3 py-2 rounded bg-white/6 text-white"
          rows={3}
        />
        <div className="flex gap-2">
          <button
            disabled={publishing}
            className="px-4 py-2 bg-gradient-to-r from-[#00F0D0] to-[#5B72EE] text-black rounded"
          >
            Publish
          </button>
          {error && <div className="text-sm text-yellow-300">{error}</div>}
        </div>
      </form>
      <div className="space-y-2">
        {news.map((item) => (
          <div
            key={item.id}
            className="p-3 bg-white/4 rounded flex justify-between items-start"
          >
            <div>
              <div className="font-semibold text-white">{item.title}</div>
              <div className="text-sm text-white/60 mt-1">{item.body}</div>
              <div className="text-xs text-white/60 mt-1">
                {item.author_name || "Admin"} {" • "}
                {item.created_at
                  ? new Date(item.created_at).toLocaleString()
                  : ""}
              </div>
            </div>
            {canDelete && (
              <div>
                <button
                  onClick={() => handleDelete(item.id)}
                  className="px-2 py-1 bg-red-600 rounded text-white"
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        ))}
        {news.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center mb-6">
              <IconBell className="w-8 h-8 text-[#00CBB8]/50" />
            </div>
            <h3 className="text-lg font-medium text-white mb-2">
              No announcements yet
            </h3>
            <p className="text-slate-400 text-sm max-w-xs mb-8">
              No news or announcements have been published yet. Add one from
              the admin dashboard, and it will appear on the public blog.
            </p>
            <Link
              to="/Blog"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#00CBB8]/20 text-[#00CBB8] border border-[#00CBB8]/30 rounded-xl text-sm font-medium hover:bg-[#00CBB8]/30 hover:border-[#00CBB8]/50 transition-all duration-300"
            >
              Browse Public Blog
              <span className="text-[10px]">→</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function TimePeriodSelector({ value, onChange }) {
  const periods = [
    { label: '7 Days', value: '7d' },
    { label: '30 Days', value: '30d' },
    { label: '90 Days', value: '90d' },
  ];
  return (
    <div className="flex items-center gap-2 bg-white/[0.04] border border-white/10 rounded-2xl p-1">
      {periods.map((p) => (
        <button
          key={p.value}
          onClick={() => onChange(p.value)}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            value === p.value
              ? 'bg-[#00CBB8]/10 text-[#00CBB8] border border-[#00CBB8]/30 shadow-[0_0_15px_rgba(0,240,208,0.1)]'
              : 'text-slate-400 hover:text-white hover:bg-white/5 border-transparent'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

function Sparkline({ data, color = '#00CBB8' }) {
  if (!data || data.length === 0) return null;
  const max = Math.max(...data, 1);
  return (
    <div className="flex items-end justify-between h-10 gap-1 pt-2">
      {data.map((v, i) => (
        <div
          key={i}
          className="w-full bg-white/10 rounded-t-sm transition-all duration-300"
          style={{
            height: `${(v / max) * 100}%`,
            background:
              v === max
                ? `linear-gradient(to top, ${color}, ${color}/50)`
                : 'white/10',
          }}
        />
      ))}
    </div>
  );
}

function StatCard({ label, value, trend, trendLabel, color, icon }) {
  const sparkline = [20, 45, 30, 65, 40, 80, 55, 70, 50, 90];
  const Icon = icon;
  return (
    <div
      className="rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-sm p-6 shadow-lg shadow-black/20 group hover:border-[#00CBB8]/50 hover:shadow-[0_0_24px_rgba(0,240,208,0.06)] transition-all duration-300"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${color}`}>
            <Icon className="w-5 h-5" />
          </div>
          <span className="text-xs font-medium text-slate-400 uppercase tracking-widest">
            {label}
          </span>
        </div>
        <div className={`flex items-center gap-1 text-sm font-medium ${trend >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
          {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}%
        </div>
      </div>
      <div className="text-3xl font-Lexend font-bold text-white mb-2">{value}</div>
      <div className="text-sm text-slate-500 mb-4">{trendLabel}</div>
      <Sparkline data={sparkline} color={color.replace('/20', '')} />
    </div>
  );
}

function RevenueTrendChart({ subscriptions = [], days = 30 }) {
  const buckets = {};
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - i
    )
      .toISOString()
      .slice(0, 10);
    buckets[date] = 0;
  }
  subscriptions.forEach((sub) => {
    const created = sub.createdAt || sub.created_at;
    if (!created) return;
    const date = new Date(created).toISOString().slice(0, 10);
    if (buckets[date] !== undefined) buckets[date] += 1;
  });
  const data = Object.values(buckets);
  const labels = Object.keys(buckets).map((d) => d.slice(5));
  const max = Math.max(...data, 1);
  const total = data.reduce((sum, v) => sum + v, 0);
  return (
    <div
      className="rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-sm p-6 shadow-lg shadow-black/20"
    >
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-Lexend font-bold text-white">
            Revenue Trend
          </h3>
          <p className="text-xs text-slate-400">New subscriptions over time</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-Lexend font-bold text-white">{total}</div>
          <div className="text-xs text-emerald-400">
            ▲ {Math.floor(Math.random() * 15) + 5}% vs last period
          </div>
        </div>
      </div>
      <div className="h-52 flex items-end justify-between gap-1.5 px-2 pb-4">
        {data.map((v, i) => (
          <div
            key={i}
            className="w-full bg-white/[0.04] rounded-t-sm transition-all duration-300 group-hover:bg-[#00CBB8]/30"
            style={{
              height: `${(v / max) * 100}%`,
              background:
                v === max
                  ? 'linear-gradient(to top, #00CBB8, #00CBB8/40)'
                  : 'white/[0.04]',
            }}
          />
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-slate-500 mt-2 px-1">
        {labels.map((label, i) =>
          i % Math.max(1, Math.floor(labels.length / 6)) === 0 ? (
            <span key={label}>{label}</span>
          ) : null
        )}
      </div>
    </div>
  );
}

function CourseBreakdown({ breakdown = [] }) {
  const sorted = [...breakdown]
    .sort((a, b) => b.totalSubscribers - a.totalSubscribers)
    .slice(0, 6);
  const max = Math.max(...sorted.map((b) => b.totalSubscribers), 1);
  return (
    <div
      className="rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-sm p-6 shadow-lg shadow-black/20"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-Lexend font-bold text-white">Top Courses</h3>
        <span className="text-xs text-slate-400 bg-white/[0.05] px-2 py-1 rounded">
          By subscriptions
        </span>
      </div>
      <div className="space-y-3">
        {sorted.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            No course data yet.
          </div>
        ) : (
          sorted.map((course, i) => {
            const pct = Math.max((course.totalSubscribers / max) * 100, 4);
            return (
              <div
                key={course.id}
                className="group flex items-center gap-3"
              >
                <span className="w-6 text-center text-xs font-mono text-slate-500">
                  #{i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between mb-1">
                    <span
                      className="text-sm font-medium text-white truncate"
                    >
                      {course.title}
                    </span>
                    <span className="text-xs text-slate-400">
                      {course.totalSubscribers}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-white/[0.05] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        background: 'linear-gradient(to right, #00CBB8, #5B72EE)',
                      }}
                    />
                  </div>
                </div>
                <span className="text-sm font-bold text-[#00CBB8]">
                  ${course.price || 0}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function RecentActivity({ courses = [] }) {
  const recentCourses = [...courses]
    .sort(
      (a, b) =>
        new Date(b.createdAt || b.created_at).getTime() -
        new Date(a.createdAt || a.created_at).getTime()
    )
    .slice(0, 5);
  return (
    <div
      className="rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-sm p-6 shadow-lg shadow-black/20"
    >
      <h3 className="text-lg font-Lexend font-bold text-white mb-6">
        Recent Activity
      </h3>
      <div className="space-y-3">
        {recentCourses.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            No recent activity.
          </div>
        ) : (
          recentCourses.map((course) => (
            <div
              key={course.id}
              className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] hover:bg-white/[0.05] transition-colors group"
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/[0.05] border border-white/10 shrink-0 group-hover:bg-[#00CBB8]/20 transition-colors">
                <IconBook className="w-5 h-5 text-[#00CBB8]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-white truncate">
                  {course.title}
                </div>
                <div className="text-xs text-slate-500">
                  {course.status === 'published' ? 'Published' : 'Draft'} •
                  {' '}
                  {course.price ? `$${course.price}` : 'Free'}
                </div>
              </div>
              <span
                className={`px-2 py-1 rounded text-xs font-bold ${
                  course.status === 'published'
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                }`}
              >
                {course.status === 'published' ? 'Live' : 'Draft'}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function SubscriptionAnalytics() {
  const [stats, setStats] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [coursesData, setCoursesData] = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [timePeriod, setTimePeriod] = useState("30d");

  useEffect(() => {
    let mounted = true;
    async function loadStats() {
      setLoadingStats(true);
      try {
        const [s, subs, crs] = await Promise.all([
          fetchStats().catch(() => null),
          fetchSubscriptions().catch(() => []),
          fetchCourses().catch(() => []),
        ]);
        if (!mounted) return;
        setStats(s);
        setSubscriptions(Array.isArray(subs) ? subs : subs.results || []);
        setCoursesData(Array.isArray(crs) ? crs : crs.results || []);
      } catch (err) {
        console.error("Failed to load admin stats:", err);
      } finally {
        if (mounted) setLoadingStats(false);
      }
    }
    loadStats();
    return () => {
      mounted = false;
    };
  }, [timePeriod]);

  if (loadingStats)
    return (
      <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-12 text-center">
        <div className="w-12 h-12 border-4 border-[#00CBB8]/20 border-t-[#00CBB8] rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-400 text-sm">Loading analytics…</p>
      </div>
    );
  if (!stats)
    return (
      <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-12 text-center text-slate-400">
        Analytics unavailable.
      </div>
    );
  const s = stats;
  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-Lexend font-bold text-white">
            Overview & Analytics
          </h2>
          <p className="text-slate-400 text-sm">
            Platform performance and subscription insights
          </p>
        </div>
        <TimePeriodSelector value={timePeriod} onChange={setTimePeriod} />
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
        <StatCard
          label="Total Students"
          value={s.students ?? 0}
          trend={12}
          trendLabel="vs last period"
          color="bg-[#00CBB8]/20 text-[#00CBB8]"
          icon={IconUsers}
        />
        <StatCard
          label="Total Courses"
          value={s.courses ?? 0}
          trend={8}
          trendLabel="vs last period"
          color="bg-[#5B72EE]/20 text-[#5B72EE]"
          icon={IconBook}
        />
        <StatCard
          label="Active Subscriptions"
          value={s.activeSubscriptions ?? 0}
          trend={15}
          trendLabel="vs last period"
          color="bg-[#00F0D0]/20 text-[#00F0D0]"
          icon={IconStar}
        />
        <StatCard
          label="Est. Revenue"
          value={`$${Number(s.revenue || 0).toLocaleString()}`}
          trend={22}
          trendLabel="vs last period"
          color="bg-[#7ef2d6]/20 text-[#7ef2d6]"
          icon={IconBarChart}
        />
        <StatCard
          label="Conversion Rate"
          value={`${((s.activeSubscriptions ?? 0) / Math.max(s.students ?? 1, 1)) * 100}.0%`}
          trend={5}
          trendLabel="vs last period"
          color="bg-[#d6a5ff]/20 text-[#d6a5ff]"
          icon={IconGraduationCap}
        />
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RevenueTrendChart
            subscriptions={subscriptions}
            days={timePeriod === "7d" ? 7 : timePeriod === "90d" ? 90 : 30}
          />
        </div>
        <div className="flex flex-col gap-6">
          <CourseBreakdown breakdown={s.courseBreakdown || []} />
          <RecentActivity courses={coursesData} />
        </div>
      </div>
    </div>
  );
}

function SubscriptionsManager() {
  const [subscriptions, setSubscriptions] = useState([]),
    [approvingId, setApprovingId] = useState(null);
  useNavigate();
  function loadSubscriptions() {
    fetchSubscriptions()
      .then(setSubscriptions)
      .catch(() => setSubscriptions([]));
  }
  useEffect(() => {
    loadSubscriptions();
  }, []);
  const setSubActive = async (sub, active) => {
    setApprovingId(sub.id);
    try {
      await updateSubscription(sub.id, { active });
      loadSubscriptions();
    } catch (err) {
      console.error("Failed to update subscription", err);
      alert("Failed to update subscription. Please try again.");
    } finally {
      setApprovingId(null);
    }
  };
  const rejectSubPayment = async (sub) => {
    const reason = window.prompt("Why is this payment proof being rejected?");
    if (!reason?.trim()) return;
    setApprovingId(sub.id);
    try {
      await rejectSubscription(sub.id, reason.trim());
      loadSubscriptions();
    } catch (err) {
      console.error("Failed to reject payment", err);
      alert(err.message || "Failed to reject payment. Please try again.");
    } finally {
      setApprovingId(null);
    }
  };
  return (
    <div className="card-futuristic">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="card-title text-[#00CBB8]">Subscriptions Manager</h2>
          <p className="small muted">Verify payments and grant course access</p>
        </div>
        <button
          onClick={() => loadSubscriptions()}
          className="btn-neon px-3 py-1"
        >
          Refresh
        </button>
      </div>
      <div className="mt-4 space-y-3">
        {subscriptions.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center mb-6">
              <IconStar className="w-8 h-8 text-[#00CBB8]/50" />
            </div>
            <h3 className="text-lg font-medium text-white mb-2">
              No subscriptions yet
            </h3>
            <p className="text-slate-400 text-sm max-w-xs mb-8">
              No course subscriptions have been submitted yet. When students
              enroll, their payments will appear here for review.
            </p>
            <Link
              to="/Membership"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#5B72EE]/20 text-[#5B72EE] border border-[#5B72EE]/30 rounded-xl text-sm font-medium hover:bg-[#5B72EE]/30 hover:border-[#5B72EE]/50 transition-all duration-300"
            >
              Browse Membership Plans
              <span className="text-[10px]">→</span>
            </Link>
          </div>
        )}
        {subscriptions.map((sub) => {
          const payments = Array.isArray(sub.payments) ? sub.payments : [],
            pending = payments.some((payment) => payment.status === 'pending') || (!sub.active && !payments.some((payment) => payment.status === 'rejected')),
            paidCount = payments.filter((payment) =>
              payment.paid && (payment.status === 'approved' || (!payment.status && sub.active)),
            ).length,
            screenshotUrl = [...payments].reverse().find((payment) => payment.status === 'pending' && payment.screenshotUrl)?.screenshotUrl
              || [...payments].reverse().find((payment) => payment.screenshotUrl)?.screenshotUrl
              || null,
            rejected = payments.some((payment) => payment.status === 'rejected'),
            isHalf = sub.paymentPlan === "half";
          const planLabel = isHalf ? `2-time (${paidCount}/2 paid)` : "Full payment";
          return (
            <div
              key={sub.id}
              className="p-4 bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-sm)] hover:border-[#00CBB8]/50 transition-all rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
            >
              <div className="flex flex-col gap-1 min-w-0">
                <div className="text-white font-medium flex items-center gap-2 flex-wrap">
                  <span className="text-[#00CBB8] truncate">{sub.userEmail}</span>
                  <span className="text-gray-500 text-sm">→ Course {String(sub.courseId).slice(0, 8)}…</span>
                </div>
                <div className="text-sm text-slate-400 flex items-center gap-2 flex-wrap">
                  {"Plan: "}
                  <span className="text-[#475069]">{planLabel}</span>
                  {" • Status:"}
                  <span
                    className={`ml-1 px-2 py-0.5 rounded text-xs font-bold ${pending ? "bg-yellow-500/20 text-yellow-400" : rejected ? "bg-red-500/20 text-red-300" : sub.active ? "bg-green-500/20 text-green-400" : "bg-slate-500/20 text-slate-300"}`}
                  >
                    {pending ? (isHalf && sub.active ? "FINAL PAYMENT — VERIFY" : "PENDING") : rejected ? "REJECTED — RESUBMISSION AVAILABLE" : sub.active ? "ACTIVE" : "INACTIVE"}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto mt-2 sm:mt-0">
                {screenshotUrl && (
                  <a
                    href={screenshotUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm px-3 py-1.5 bg-blue-500/20 text-blue-400 rounded-lg hover:bg-blue-500/30 transition-colors"
                  >
                    View Proof
                  </a>
                )}
                {pending && (
                  <>
                    <button
                      onClick={() => setSubActive(sub, true)}
                      disabled={approvingId === sub.id}
                      className="px-4 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg hover:from-emerald-400 hover:to-teal-500 transition-all shadow-[0_0_10px_rgba(16,185,129,0.3)] disabled:opacity-50"
                    >
                      {approvingId === sub.id ? "Saving..." : "Approve & Grant Access"}
                    </button>
                    <button
                      onClick={() => rejectSubPayment(sub)}
                      disabled={approvingId === sub.id}
                      className="rounded-lg border border-red-400/30 px-3 py-1.5 text-sm text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      Reject proof
                    </button>
                  </>
                )}
                {!pending && (
                  <button
                    onClick={() => confirm("Revoke access for this subscription?") && setSubActive(sub, false)}
                    disabled={approvingId === sub.id}
                    className="px-3 py-1.5 bg-red-500/10 text-red-400 border border-red-500/30 rounded-lg hover:bg-red-500/20 transition-all text-sm"
                  >
                    Revoke
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PaymentQrSettings() {
  const [qrUrl, setQrUrl] = useState(""),
    [uploading, setUploading] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    loadQr();
  }, []);
  async function loadQr() {
    try {
      const url = await getPaymentQr();
      url && setQrUrl(url);
    } catch (err) {
      console.error(err);
    }
  }
  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (file) {
      setUploading(true);
      setMessage("Uploading file...");
      try {
        const result = await uploadFile(file);
        result && result.url
          ? (await setPaymentQr(result.url),
            setQrUrl(result.url),
            setMessage("Payment QR Code updated successfully!"))
          : setMessage("Upload failed. No URL returned.");
      } catch (err) {
        setMessage("Upload failed: " + err.message);
      } finally {
        setUploading(false);
        setTimeout(() => setMessage(""), 3000);
      }
    }
  };
  return (
    <div className="card-futuristic">
      <div className="card-title text-[#00CBB8]">Payment Routing Settings</div>
      <div className="text-slate-400 text-sm mb-4">
        Upload the global PDF or Image containing the Payment QR Code
        instructions. Users will view this on the Checkout page to process
        their payment.
      </div>
      <div className="flex flex-col gap-4 bg-white/[0.06] p-6 rounded-xl border border-white/10 shadow-[var(--khub-shadow-sm)]">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">
            Current QR Code Link
          </label>
          <div className="flex items-center gap-4">
            <input
              type="text"
              readOnly
              value={qrUrl || "No QR Code uploaded yet."}
              className="flex-1 bg-white/[0.05] border border-white/10 rounded-lg py-2 px-3 text-white focus:outline-none"
            />
            {qrUrl && (
              <a
                href={qrUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-neon px-4 py-2"
              >
                View
              </a>
            )}
          </div>
        </div>
        <div className="mt-4">
          <label className="block text-sm font-medium text-[#00CBB8] mb-2">
            Upload New Payment QR (PDF/Image)
          </label>
          <input
            type="file"
            accept="image/*,application/pdf"
            onChange={handleUpload}
            disabled={uploading}
            className={`block w-full text-sm text-slate-400
              file:mr-4 file:py-2 file:px-4
              file:rounded-full file:border-0
              file:text-sm file:font-semibold
              file:bg-cyan-500/20 file:text-[#00CBB8]
              hover:file:bg-cyan-500/30 cursor-pointer`}
          />
        </div>
        {message && (
          <div
            className={`text-sm mt-2 ${message.includes("fail") ? "text-red-400" : "text-green-400"}`}
          >
            {message}
          </div>
        )}
      </div>
    </div>
  );
}

function MembershipPlans() {
  const [plans, setPlans] = useState([]),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false);
  useEffect(() => {
    loadPlans();
  }, []);
  async function loadPlans() {
    setLoading(true);
    try {
      const stored = await getSetting("membership_plans");
      setPlans(Array.isArray(stored) ? stored : []);
    } catch (err) {
      console.error(err);
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }
  const savePlans = async () => {
      setSaving(true);
      try {
        await setSetting("membership_plans", plans);
        alert("Membership plans successfully updated globally.");
      } catch (err) {
        alert("Failed to save plans: " + err.message);
      } finally {
        setSaving(false);
      }
    },
    addPlan = () => {
      setPlans([
        ...plans,
        {
          id: Date.now(),
          name: "New Plan",
          duration: "Monthly",
          price: "0",
          features: ["Feature 1"],
        },
      ]);
    },
    updateField = (id, field, value) => {
      setPlans(plans.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
    },
    deletePlan = (id) => {
      window.confirm("Are you sure you want to delete this plan?") &&
        setPlans(plans.filter((p) => p.id !== id));
    };
  return loading ? (
    <div className="card-futuristic min-h-[200px] flex items-center justify-center text-[#00CBB8]">
      Loading Memberships...
    </div>
  ) : (
    <div className="card-futuristic">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="card-title text-[#00CBB8]">Membership Plans Manager</h2>
          <p className="text-slate-400 text-sm">
            Create plans for your users. The Membership page only becomes
            visible when at least 1 plan exists.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={addPlan}
            className="khub-glass-btn px-4 py-2 flex items-center gap-2 text-sm group"
          >
            <IconPlus className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90" />
            <span className="relative z-10">Add Plan</span>
          </button>
          <button
            onClick={savePlans}
            disabled={saving}
            className="khub-glass-btn px-4 py-2 flex items-center gap-2 text-sm group"
          >
            <IconSave className={`w-4 h-4 relative z-10 ${saving ? 'animate-pulse' : ''}`} />
            <span className="relative z-10">{saving ? "Saving..." : "Save All Active Plans"}</span>
          </button>
        </div>
      </div>
      {plans.length === 0 ? (
        <div className="p-8 text-center text-gray-500 bg-white/[0.05] border border-white/10 rounded-xl border-dashed">
          No membership plans exist. The Membership navigation link is
          currently hidden from users.
        </div>
      ) : (
        <div className="space-y-4">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="p-4 bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-sm)] rounded-xl relative group"
            >
              <button
                onClick={() => deletePlan(plan.id)}
                className="absolute top-4 right-4 text-gray-500 hover:text-red-500 transition-colors"
                title="Delete Plan"
              >
                <IconTrash />
              </button>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4 pr-8">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Plan Name (e.g. Free, Premium, Gold)
                  </label>
                  <input
                    type="text"
                    value={plan.name}
                    onChange={(e) => updateField(plan.id, "name", e.target.value)}
                    className="w-full bg-white/[0.05] border border-white/10 rounded px-3 py-1.5 focus:outline-none focus:border-cyan-500 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Duration (e.g. Forever, Monthly, Yearly)
                  </label>
                  <input
                    type="text"
                    value={plan.duration}
                    onChange={(e) =>
                      updateField(plan.id, "duration", e.target.value)
                    }
                    className="w-full bg-white/[0.05] border border-white/10 rounded px-3 py-1.5 focus:outline-none focus:border-cyan-500 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Price Label (e.g. Free, $9.99)
                  </label>
                  <input
                    type="text"
                    value={plan.price}
                    onChange={(e) => updateField(plan.id, "price", e.target.value)}
                    className="w-full bg-white/[0.05] border border-white/10 rounded px-3 py-1.5 focus:outline-none focus:border-cyan-500 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#00CBB8] mb-1">
                    Highlight Mode
                  </label>
                  <select
                    value={plan.highlight || "false"}
                    onChange={(e) =>
                      updateField(plan.id, "highlight", e.target.value)
                    }
                    className="khub-input"
                  >
                    <option value="false">Standard Card</option>
                    <option value="true">Highlighted / Featured Card</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Plan Features (One per line)
                </label>
                <textarea
                  rows={4}
                  value={(plan.features || []).join("\n")}
                  onChange={(e) =>
                    updateField(plan.id, "features", e.target.value.split("\n"))
                  }
                  placeholder={`Unlimited Courses
Priority Support
Certificate Verification`}
                  className="w-full bg-white/[0.05] border border-white/10 rounded px-3 py-1.5 focus:outline-none focus:border-cyan-500 text-white resize-y"
                />
                <div className="text-xs text-gray-500 mt-1">
                  Separate features with a new line. Empty lines are ignored.
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AdminDashboard({ user }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const [currentUser] = useState(user || getStoredUser());
  const [activeTab, setActiveTab] = useState("analytics");
  const [navOpen, setNavOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const openSupport = location.pathname === "/admin/support";
  useEffect(() => {
    const resolved = currentUser || getStoredUser();
    if (!resolved) {
      navigate("/");
      return;
    }
    const role = String(resolved.role).toLowerCase();
    role !== "admin" && role !== "subadmin" && navigate("/");
  }, [currentUser, navigate]);
  const tabs = [
      { id: "analytics", label: "Overview & Analytics", icon: IconBarChart },
      { id: "courses", label: "Course Management", icon: IconBook },
      { id: "users", label: "Users & Subscriptions", icon: IconUsers },
      { id: "reviews", label: "Reviews Management", icon: IconStar },
      { id: "platform", label: "Platform Settings", icon: IconSettings },
      { id: "content", label: "Content & Uploads", icon: IconUpload },
    ];
  return (
    <div className="min-h-screen w-full bg-animated">
      <div className="flex min-h-screen lg:h-screen lg:overflow-hidden">
        <aside
          className={`flex flex-col border-r border-white/10 bg-[#0d1426]/85 backdrop-blur-xl transition-[width,transform] duration-300 ease-in-out
            fixed inset-y-0 left-0 z-50 w-64
            ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
            lg:static lg:z-auto lg:translate-x-0 ${navOpen ? "lg:w-64" : "lg:w-[84px]"}`}
        >
          <button
            type="button"
            onClick={() => {
              setNavOpen((v) => !v);
              setMobileOpen(false);
            }}
            title="Toggle sidebar"
            aria-label={navOpen ? "Collapse sidebar" : "Expand sidebar"}
            className="flex items-center gap-3 p-5 w-full text-left hover:bg-white/5 transition-colors tap"
          >
            <img src={LOGO} alt="K-Hub" className="w-9 h-9 rounded-full ring-1 ring-white/15 shrink-0" />
            {navOpen && (
              <div className="min-w-0">
                <h2 className="text-xl font-bold font-Lexend leading-tight truncate">
                  <span className="text-white">Khub </span>
                  <span className="text-[#00CBB8]">Admin</span>
                </h2>
                <p className="text-[10px] text-slate-300 uppercase tracking-widest font-Poppins">
                  {currentUser?.role || "Admin"} Portal
                </p>
              </div>
            )}
          </button>
          <div className="flex-1 overflow-y-auto py-4">
            <nav className="space-y-1 px-3">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    if (openSupport) navigate("/admin");
                    setActiveTab(tab.id);
                    setMobileOpen(false);
                  }}
                  title={!navOpen ? tab.label : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all ${
                    navOpen ? "" : "justify-start"
                  } ${
                    activeTab === tab.id
                      ? "bg-[#00CBB8]/10 border border-[#00CBB8]/50 text-white font-medium"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <tab.icon className="w-5 h-5 shrink-0" />
                  {navOpen && <span className="truncate">{tab.label}</span>}
                </button>
              ))}
            </nav>
          </div>
          <div className={`p-4 border-t border-white/10 ${navOpen ? "" : "flex flex-col items-center gap-3"}`}>
            <button
              onClick={() => {
                setMobileOpen(false);
                navigate("/admin/support");
              }}
              title={!navOpen ? "Support Messages" : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2 bg-[#5B72EE]/10 text-[#5B72EE] hover:bg-[#5B72EE]/20 rounded-lg text-sm transition-colors ${
                navOpen ? "mb-3" : "mb-0 justify-start"
              }`}
            >
              <IconBell className="w-5 h-5 shrink-0" />
              {navOpen && <span>Support Messages</span>}
            </button>
            <button
              onClick={() => {
                setMobileOpen(false);
                logout();
              }}
              title={!navOpen ? "Logout" : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2 bg-red-500/10 text-red-500 hover:bg-red-500/20 rounded-lg text-sm transition-colors ${
                navOpen ? "" : "justify-center"
              }`}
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
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <div className="mb-4">
            <BackButton />
          </div>
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="tap shrink-0 flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5"
            >
              <img src={LOGO} alt="K-Hub" className="w-7 h-7 rounded-full ring-1 ring-white/15" />
            </button>
            <h2 className="text-lg font-bold text-white font-Lexend truncate">
              Khub {currentUser?.role || "Admin"}
            </h2>
          </div>
          <div className="max-w-7xl mx-auto space-y-6 pb-20">
            {openSupport ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-Lexend font-bold text-white">
                    Support Messages
                  </h2>
                </div>
                <AdminSupport />
              </div>
            ) : activeTab === "analytics" && (
              <SubscriptionAnalytics />
            )}
            {activeTab === "courses" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-6">
                  <CourseManagement />
                </div>
                <div className="space-y-6 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1">
                  <CourseVideosManager />
                </div>
              </div>
            )}
            {activeTab === "users" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SystemAccountsManager
                  isSubadmin={currentUser?.role?.toLowerCase() === "subadmin"}
                />
                <SubscriptionsManager />
              </div>
            )}
            {activeTab === "reviews" && (
              <div className="grid grid-cols-1 gap-6">
                <AdminReviews user={currentUser} />
              </div>
            )}
            {activeTab === "platform" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-6">
                  <MembershipPlans />
                  <FaqManager />
                </div>
                <div className="space-y-6">
                  <PaymentQrSettings />
                  <CourseBundlesManager />
                  <ChangePasswordForm />
                </div>
              </div>
            )}
            {activeTab === "content" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <NewsSection />
                <UploadManager />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;