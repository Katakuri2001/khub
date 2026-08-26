import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchBundles } from '../api/bundlesApi';
import { MdGroups } from 'react-icons/md';
import StatsBar from '../components/StatsBar';
import LiveReviews from '../components/LiveReviews';
import PopularCourses from '../components/PopularCourses';
import AnimatedCourses from '../components/AnimatedCourses';
import Faq from '../components/Faq';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import {
  IconPlay,
  IconBook,
  IconUsers,
  IconCheck,
  IconAward,
} from '../components/Icons';

const IMAGES = {
  hero: '/assets/download-tVH3GV43.jfif',
  banner: '/assets/Rectangle%20323-uFC9lA8I.png',
  teacher: '/assets/confident-teacher-explaining-lesson-pupils%201-DsB1U4nv.png',
  zoom: '/assets/Rectangle%2032-DJorTyOY.png',
  instructors: '/assets/Rectangle%2019-Bq8nVZiE.png',
  students: '/assets/Rectangle%2021-DsLz5l0O.png',
};

const FEATURES = [
  {
    icon: <IconBook className="text-white text-[24px]" />,
    iconBg: '#5B72EE',
    title: 'Wide Variety of Classes to choose',
    text: 'Over 20+ courses related to Engineering softwares and Languages.',
  },
  {
    icon: <IconAward className="text-white text-[24px]" />,
    iconBg: '#00CBB8',
    title: 'Can choose based on your schedules',
    text: 'Weekday and weekend classes so learning never clashes with daily life.',
  },
  {
    icon: <MdGroups className="text-white text-[26px]" />,
    iconBg: '#29B9E7',
    title: 'Create Community',
    text: 'Discussion spaces that encourage brainstorming and real connection.',
  },
];

const MEETING_STEPS = [
  { step: '1', title: 'You Appoint', text: 'Pick a course and tap “Request 1-on-1” to book a private meeting with a teacher.' },
  { step: '2', title: 'We Review', text: 'The teacher or admin instantly receives your request in their dashboard notifications.' },
  { step: '3', title: 'You Get Notified', text: 'Once confirmed, a reply notification lands straight in your account with the details.' },
];

function OverlayCard({ img, alt, title, cta, to }) {
  return (
    <Link to={to} className="khub-overlay-card relative w-full lg:w-auto group cursor-pointer mt-6 lg:mt-10">
      <div className="w-full h-[280px] sm:h-[300px] lg:w-[500px] lg:h-[350px] overflow-hidden rounded-2xl brightness-[0.72]">
        <img src={img} alt={alt} loading="lazy" className="w-full h-full object-cover" />
      </div>
      <div className="absolute inset-0 flex justify-center items-center w-full h-full">
        <div className="flex flex-col justify-center items-center px-4 text-center">
          <h3 className="font-Poppins text-xl md:text-2xl text-white font-semibold uppercase drop-shadow">{title}</h3>
          <span className="mt-5 inline-flex justify-center items-center px-8 h-[48px] rounded-full border border-white/70 bg-white/10 backdrop-blur-sm font-Poppins text-white text-sm group-hover:bg-[#00CBB8] group-hover:border-[#00CBB8] group-hover:text-[#06202b] transition-all duration-200">
            {cta}
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function Home() {
  const [bundles, setBundles] = useState([]);

  useEffect(() => {
    async function load() {
      try {
        const data = await fetchBundles();
        setBundles(data || []);
      } catch (err) {
        console.error('Failed to load bundles', err);
      }
    }
    load();
  }, []);

  return (
    <div className="min-h-screen w-full bg-animated overflow-x-hidden">
      <Navbar />

      {/* ================= HERO ================= */}
      <section className="relative w-full khub-hero-radial overflow-hidden">
        <header className="container mx-auto px-4 sm:px-6 lg:px-12 pt-16 pb-14 lg:pt-20 lg:pb-16 text-center">
          <h1 className="font-Lexend font-bold text-[32px] leading-tight sm:text-5xl lg:text-[56px] tracking-wide text-white fade-in-up">
            Course Anytime, <span className="gradient-text">Any Where.</span>
          </h1>
          <p className="mt-5 font-Poppins text-base sm:text-lg lg:text-xl text-slate-300 max-w-2xl mx-auto fade-in-up" style={{ animationDelay: '0.1s' }}>
            Start a new journey to improve your skills with us — online, on your schedule.
          </p>
          <div className="mt-10 flex justify-center gap-x-4 gap-y-3 flex-wrap fade-in-up" style={{ animationDelay: '0.2s' }}>
            <Link
              to="/Course"
              className="khub-pill-dark w-[160px] sm:w-[180px] lg:w-[200px] h-[50px] lg:h-[58px] font-Lexend text-base lg:text-lg select-none"
            >
              Explore
            </Link>
            <Link
              to="/Blog"
              className="khub-pill-outline w-[160px] sm:w-[180px] lg:w-[200px] h-[50px] lg:h-[58px] font-Lexend text-base lg:text-lg select-none"
            >
              About Us
            </Link>
          </div>
        </header>
      </section>

      {/* ================= STATS ================= */}
      <StatsBar />

      {/* ================= FEATURES ================= */}
      <section className="container mx-auto px-4 sm:px-6 mt-16">
        <div className="md:w-[800px] w-full mx-auto mb-16 text-center px-2 fade-in-up">
          <h2 className="font-bold mb-4 font-Lexend text-[22px] sm:text-[28px] lg:text-[32px] leading-snug text-white">
            All-In-One <span className="gradient-text">Learning Space &amp; Virtual Campus</span>
          </h2>
          <p className="font-Poppins text-slate-400 text-sm sm:text-base">
            K-Hub is a virtual campus where students can learn everything they want based on their interest,
            profession and available time — offering both online classes and face-to-face Zoom classes.
          </p>
        </div>

        <div className="w-full flex justify-center items-stretch flex-col md:flex-row gap-y-12 md:gap-y-0 md:gap-x-[46px] relative pt-10 pb-6">
          {FEATURES.map((f) => (
            <div key={f.title} className="khub-feature-card w-full max-w-[320px] mx-auto md:mx-0 p-6 min-h-[290px] flex justify-center items-center cursor-pointer">
              <div className="text-center mt-8">
                <h3 className="khub-feature-title mb-3 font-Poppins text-[17px] font-semibold">{f.title}</h3>
                <p className="khub-feature-text text-sm">{f.text}</p>
              </div>
              <div
                className="khub-feature-icon absolute left-1/2 -translate-x-1/2 top-[-32px] w-[64px] h-[64px] rounded-full flex justify-center items-center shadow-lg"
                style={{ background: f.iconBg }}
              >
                {f.icon}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ================= IMAGE BAND ================= */}
      <section className="w-full khub-img-band overflow-hidden bg-[#131a30] h-[240px] sm:h-[360px] lg:h-[500px] mt-8 mb-4">
        <img src={IMAGES.banner} alt="Students learning on K-Hub" loading="lazy" className="w-full h-full object-cover" />
      </section>

      {/* ================= WHAT IS K-HUB — REDESIGNED ================= */}
      <section id="what-is-khub" className="container mx-auto px-4 sm:px-6 lg:px-12 mt-16 lg:mt-24 scroll-mt-24">
        <div className="relative rounded-[28px] lg:rounded-[40px] border border-white/10 bg-gradient-to-br from-white/[0.05] via-white/[0.02] to-transparent backdrop-blur-sm overflow-hidden">
          {/* decorative glows */}
          <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#5B72EE]/15 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 w-80 h-80 rounded-full bg-[#00CBB8]/12 blur-[100px]" />

          <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 p-6 sm:p-10 lg:p-14 items-center">
            {/* Copy */}
            <div className="fade-in-up">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.28em] text-[#00CBB8] font-Poppins">
                <span className="w-6 h-px bg-[#00CBB8]/60 inline-block" />
                What is K-Hub?
              </span>
              <h2 className="mt-4 font-Lexend text-[26px] sm:text-3xl lg:text-[40px] font-bold leading-tight text-white">
                One campus for{' '}
                <span className="gradient-text">learning, teaching</span>{' '}
                and growing together.
              </h2>
              <p className="mt-5 text-slate-400 font-Poppins text-sm sm:text-base leading-relaxed max-w-xl">
                K-Hub lets educators build online classes, store course materials, manage assignments and quizzes,
                track due dates and give students feedback — all in one secure platform, on any device.
              </p>

              <ul className="mt-7 space-y-4">
                {[
                  ['Learn', 'Stream structured lessons at your own pace with free previews on every course.'],
                  ['Teach', 'Apply as a teacher, get approved by admins and publish to thousands of students.'],
                  ['Grow', 'Track completion live, book 1-on-1 Zoom sessions and join the community.'],
                ].map(([title, text], i) => (
                  <li key={title} className="flex items-start gap-4 reveal-card" style={{ animationDelay: `${i * 120}ms` }}>
                    <span className="shrink-0 w-9 h-9 rounded-xl bg-[#00CBB8]/15 border border-[#00CBB8]/30 text-[#00CBB8] font-Lexend font-bold flex items-center justify-center text-sm">
                      {i + 1}
                    </span>
                    <p className="text-sm sm:text-[15px] font-Poppins leading-relaxed">
                      <span className="text-white font-semibold">{title}. </span>
                      <span className="text-slate-400">{text}</span>
                    </p>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/Course" className="khub-pill-dark px-7 py-3 text-sm font-Poppins">
                  Start Learning
                </Link>
                <Link to="/TeacherApplicationForm" className="khub-pill-outline px-7 py-3 text-sm font-Poppins">
                  Teach on K-Hub
                </Link>
              </div>
            </div>

            {/* Visual composition */}
            <div className="relative fade-in-right">
              <div className="rounded-3xl overflow-hidden border border-white/10 shadow-[var(--khub-shadow-lg)]">
                <img
                  src={IMAGES.teacher}
                  alt="Teacher explaining a lesson"
                  loading="lazy"
                  className="w-full h-[260px] sm:h-[340px] lg:h-[420px] object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                <button
                  aria-label="Watch introduction"
                  onClick={(e) => e.preventDefault()}
                  className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-white/15 backdrop-blur-md border border-white/40 flex items-center justify-center hover:scale-110 hover:bg-[#00CBB8] hover:border-[#00CBB8] transition-all duration-300"
                >
                  <IconPlay className="text-white text-2xl translate-x-0.5" />
                </button>
              </div>
              {/* floating stat card */}
              <div className="absolute -bottom-5 left-4 sm:left-8 glass-morphism rounded-2xl px-5 py-4 flex items-center gap-4 float-animation">
                <span className="w-11 h-11 rounded-xl bg-[#00CBB8]/15 border border-[#00CBB8]/35 flex items-center justify-center text-[#00CBB8]">
                  <IconCheck />
                </span>
                <div>
                  <p className="text-white font-Lexend font-bold text-lg leading-none">100% Verified</p>
                  <p className="text-slate-400 text-xs mt-1 font-Poppins">manual payment approval</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* For Instructors / Students */}
      <section className="w-full py-10 px-4 sm:px-6 flex justify-center items-center mt-10">
        <div className="w-full flex flex-col lg:flex-row justify-evenly items-center gap-x-[60px]">
          <OverlayCard
            img={IMAGES.instructors}
            alt="Teaching on K-Hub"
            title="For Instructors"
            cta="Start a class today"
            to="/TeacherApplicationForm"
          />
          <OverlayCard
            img={IMAGES.students}
            alt="Learning on K-Hub"
            title="For Students"
            cta="Explore Courses Now!"
            to="/Course"
          />
        </div>
      </section>

      {/* ================= SERVICES ================= */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-12 mt-14">
        <div className="text-center mb-10 fade-in-up">
          <h2 className="font-Lexend text-2xl sm:text-3xl font-bold text-white">
            Our <span className="gradient-text">Services</span>
          </h2>
          <p className="mt-2 text-slate-400 font-Poppins text-sm sm:text-base">Two powerful ways to learn — pick what fits you best.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          <div className="group relative rounded-3xl overflow-hidden border border-white/10 shadow-[var(--khub-shadow-md)] hover:border-[#00CBB8]/40 transition-colors fade-in-left">
            <img src={IMAGES.zoom} alt="Online learning" loading="lazy" className="w-full h-52 sm:h-64 object-cover group-hover:scale-105 transition-transform duration-700" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f1e]/95 via-[#0b0f1e]/45 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 text-left">
              <span className="text-[10px] uppercase tracking-[0.25em] text-[#00CBB8] font-bold">Online Learning</span>
              <h4 className="text-lg sm:text-xl font-bold text-white mt-1 font-Lexend">Anytime, Anywhere Access</h4>
              <p className="text-slate-300 text-xs sm:text-sm mt-1 font-Poppins">
                Stream recorded lessons 24/7 from any device. Free previews available on every course.
              </p>
            </div>
          </div>
          <div className="group relative rounded-3xl overflow-hidden border border-white/10 shadow-[var(--khub-shadow-md)] hover:border-[#29B9E7]/40 transition-colors bg-gradient-to-br from-[#5B72EE] via-[#4b5fd6] to-[#29B9E7] fade-in-right">
            <div className="w-full h-52 sm:h-64 relative overflow-hidden flex items-center justify-center">
              <div className="absolute inset-0 opacity-25 bg-[radial-gradient(circle_at_30%_30%,white,transparent_50%)]" />
              {[0, 1, 2, 3].map((n) => (
                <div
                  key={n}
                  className={`absolute w-14 h-14 sm:w-20 sm:h-20 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center float-animation shadow-xl`}
                  style={{
                    left: `${16 + n * 18}%`,
                    top: `${n % 2 === 0 ? 26 : 44}%`,
                    animationDelay: `${n * 0.7}s`,
                    zIndex: n === 0 ? 10 : 1,
                    transform: `scale(${n === 0 ? 1.35 : 1})`,
                  }}
                >
                  <MdGroups className={n === 0 ? 'text-white text-xl' : 'text-white/60 text-lg'} />
                </div>
              ))}
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-[#0b0f1e]/95 via-[#0b0f1e]/55 to-transparent text-left">
              <span className="text-[10px] uppercase tracking-[0.25em] text-white/85 font-bold">Zoom Meetings</span>
              <h4 className="text-lg sm:text-xl font-bold text-white mt-1 font-Lexend">Individual &amp; Group Live Classes</h4>
              <p className="text-slate-200 text-xs sm:text-sm mt-1 font-Poppins">
                Book private 1-on-1 coaching or join live group sessions with your teachers over Zoom.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= LIVE COURSES FROM BACKEND ================= */}
      <AnimatedCourses limit={6} />

      <PopularCourses />

      {bundles && bundles.length > 0 && (
        <section className="container mx-auto px-4 sm:px-6 lg:px-12 mt-12">
          <h3 className="font-Lexend text-2xl font-semibold mb-5 text-white">
            Bundles &amp; <span className="gradient-text">Discounts</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {bundles.map((bundle) => (
              <div key={bundle.id} className="card-futuristic">
                <h4 className="card-title">{bundle.title}</h4>
                <div className="text-sm font-semibold text-[#00CBB8]">{bundle.discount_percent}% off</div>
                <div className="mt-2 text-sm text-slate-400">
                  Includes {Array.isArray(bundle.course_ids) ? bundle.course_ids.length : 0} courses
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ================= MEETING LOOP ================= */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-12 mt-16">
        <div className="text-center mb-12 fade-in-up">
          <h2 className="font-Lexend text-2xl sm:text-3xl font-bold text-white">
            Book a Private Meeting, <span className="gradient-text">Get Notified Back</span>
          </h2>
          <p className="mt-2 text-slate-400 font-Poppins text-sm sm:text-base">A simple three-step loop between you, your teacher and our admin.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {MEETING_STEPS.map((s, i) => (
            <div key={s.step} className={`relative text-center fade-in-up ${i < 2 ? 'step-line' : ''}`} style={{ animationDelay: `${i * 0.15}s` }}>
              <div className="w-20 h-20 mx-auto rounded-full bg-white/[0.04] border border-[#00CBB8]/30 shadow-[0_0_24px_rgba(0,203,184,0.12)] flex items-center justify-center text-3xl font-black font-Lexend text-[#00CBB8]">
                {s.step}
              </div>
              <h4 className="mt-4 font-bold text-white font-Poppins">{s.title}</h4>
              <p className="mt-2 text-sm text-slate-400 max-w-xs mx-auto font-Poppins">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ================= LIVE REVIEWS (WebSocket) ================= */}
      <LiveReviews />

      {/* ================= FAQ (admin-managed) ================= */}
      <Faq />

      <Footer />
    </div>
  );
}
