import { useEffect, useRef, useState } from 'react';
import { fetchStats } from '../api/statsApi';

function AnimatedNumber({ end, duration = 2000, suffix = '', prefix = '' }) {
  const [value, setValue] = useState(0);
  const [started, setStarted] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started) setStarted(true);
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [started]);

  useEffect(() => {
    if (!started || end === 0) return;
    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.floor(eased * end));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [started, end, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {value.toLocaleString()}
      {suffix}
    </span>
  );
}

function StatCard({ value, suffix, label, delay, icon }) {
  return (
    <div
      className="stats-card group relative flex flex-col items-center gap-2 p-5 rounded-2xl bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-sm)] hover:border-[#00CBB8]/40 transition-all duration-500 hover-lift"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="text-xl mb-1 opacity-70 group-hover:opacity-100 transition-opacity">{icon}</div>
      <h2 className="text-3xl sm:text-4xl font-extrabold font-Lexend text-white">
        <AnimatedNumber end={value} suffix={suffix} />
      </h2>
      <p className="text-xs sm:text-sm text-slate-300 font-medium tracking-wide uppercase font-Poppins">{label}</p>
    </div>
  );
}

export default function StatsBar() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    fetchStats().then((data) => {
      if (data) setStats(data);
    });
  }, []);

  if (!stats) return null;

  const items = [
    { value: stats.students ?? 0, suffix: '+', label: 'Students', icon: '\u{1F393}' },
    { value: stats.courses ?? 0, suffix: '+', label: 'Courses', icon: '\u{1F4DA}' },
    { value: stats.teachers ?? 0, suffix: '', label: 'Expert Teachers', icon: '\u{1F468}\u200D\u{1F3EB}' },
    {
      value: stats.activeSubscriptions ?? 0,
      suffix: '',
      label: 'Active Learners',
      icon: '\u{1F680}',
    },
  ].filter((item) => item.value > 0);

  return (
    <section className="container mx-auto px-6 lg:px-12 mt-10">
      <style>{`
        .stats-card {
          opacity: 0;
          transform: translateY(20px);
          animation: statsSlideIn 0.6s ease-out forwards;
        }
        @keyframes statsSlideIn {
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {items.map((item, i) => (
          <StatCard key={item.label} {...item} delay={i * 150} />
        ))}
      </div>
    </section>
  );
}