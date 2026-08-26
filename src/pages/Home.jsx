import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaClipboardList } from 'react-icons/fa6';
import { MdOutlineDateRange } from 'react-icons/md';
import { MdGroups } from 'react-icons/md';
import { fetchBundles } from '../api/bundlesApi';
import CourseCarousel from '../components/CourseCarousel';
import StatsBar from '../components/StatsBar';
import Reviews from '../components/Reviews';
import PopularCourses from '../components/PopularCourses';
import TestimonialsMarquee from '../components/TestimonialsMarquee';
import Faq from '../components/Faq';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import { IconPlay } from '../components/Icons';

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
    icon: <FaClipboardList className="text-white text-[28px]" />,
    iconBg: '#5B72EE',
    title: 'Wide Variety of Classes to choose',
    text: 'Over 20+ courses related to Engineering softwares and Languages.',
  },
  {
    icon: <MdOutlineDateRange className="text-white text-[30px]" />,
    iconBg: '#00CBB8',
    title: 'Can choose based on your schedules',
    text: 'Offers classes on Weekdays or Weekends allowing students to learn new skills without impacting daily life schedules.',
  },
  {
    icon: <MdGroups className="text-white text-[30px]" />,
    iconBg: '#29B9E7',
    title: 'Create Community',
    text: 'Allowing students to discuss with each other not only encourage brainstorming but also create Community.',
  },
];

const MEETING_STEPS = [
  { step: '1', title: 'You Appoint', text: 'Pick a course and tap “Request 1-on-1” to book a private meeting with a teacher.' },
  { step: '2', title: 'We Review', text: 'The teacher or admin instantly receives your request in their dashboard notifications.' },
  { step: '3', title: 'You Get Notified', text: 'Once confirmed, a reply notification lands straight in your account with the details.' },
];

function OverlayCard({ img, alt, title, cta, to }) {
  return (
    <Link to={to} className="khub-overlay-card relative w-full lg:w-auto group cursor-pointer mt-[50px]">
      <div className="w-full h-[300px] lg:w-[500px] lg:h-[350px] overflow-hidden rounded-2xl brightness-[0.72]">
        <img src={img} alt={alt} className="w-full h-full object-cover" />
      </div>
      <div className="absolute inset-0 flex justify-center items-center w-full h-full">
        <div className="flex flex-col justify-center items-center px-4 text-center">
          <h3 className="font-Poppins text-xl md:text-2xl text-white font-semibold uppercase drop-shadow">{title}</h3>
          <span className="w-[200px] flex justify-center items-center mt-5 border border-white rounded-full h-[50px] font-Poppins text-white bg-white/10 backdrop-blur-sm group-hover:bg-[#29B9E7]/70 transition-all duration-200">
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
    <div className="min-h-screen w-full bg-animated">
      <Navbar />

      {/* Hero */}
      <section className="relative w-full khub-hero-radial overflow-hidden">
        <header className="container mx-auto px-6 lg:px-12 pt-20 pb-16 lg:pt-24 lg:pb-20 text-center">
          <h1 className="font-Lexend font-bold text-4xl md:text-5xl lg:text-[52px] tracking-wide text-[#37455e] fade-in-up">
            Course Anytime, Any Where.
          </h1>
          <p className="mt-5 font-Lexend text-lg md:text-2xl text-[#696984] fade-in-up" style={{ animationDelay: '0.1s' }}>
            Start a new journey to improve Your skills with us.
          </p>
          <div className="mt-12 flex justify-center gap-x-5 gap-y-4 flex-wrap fade-in-up" style={{ animationDelay: '0.2s' }}>
            <Link to="/Course" className="khub-pill-dark w-[170px] lg:w-[200px] h-[52px] lg:h-[60px] font-Lexend text-base lg:text-lg select-none">
              Explore
            </Link>
            <a href="#what-is-khub" className="khub-pill-outline w-[170px] lg:w-[200px] h-[52px] lg:h-[60px] font-Lexend text-base lg:text-lg select-none">
              About Us
            </a>
          </div>
        </header>
      </section>

      {/* Stats */}
      <StatsBar />

      {/* All-in-one + features */}
      <section className="mt-14 w-full px-5">
        <div className="md:w-[800px] w-full mx-auto mb-[90px] text-center">
          <h2 className="font-bold mb-5 font-Poppins text-[26px] lg:text-[30px] leading-snug">
            <span className="text-[#2F327D]">All-In-One </span>
            <span className="text-[#00CBB8]">Learning Space &amp; Virtual Campus</span>
          </h2>
          <p className="font-Poppins text-[#696984]">
            K-Hub is a virtual campus where students can learn everything they want based on their interest,
            profession and available time — offering both online classes and face-to-face Zoom classes.
          </p>
        </div>

        <div className="w-full flex justify-center items-center flex-col lg:flex-row gap-y-[70px] lg:gap-y-0 gap-x-[50px] relative mb-[40px] pt-10">
          {FEATURES.map((f) => (
            <div key={f.title} className="khub-feature-card w-[300px] max-w-full p-6 h-[320px] flex justify-center items-center cursor-pointer group">
              <div className="w-[210px] mt-10 text-center">
                <h3 className="khub-feature-title mb-4 font-Poppins text-[17px] font-semibold">{f.title}</h3>
                <p className="khub-feature-text">{f.text}</p>
              </div>
              <div
                className="khub-feature-icon w-[75px] h-[75px] absolute left-1/2 -translate-x-1/2 top-[-35px] rounded-full flex justify-center items-center shadow-lg"
                style={{ background: f.iconBg }}
              >
                {f.icon}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Image band */}
      <section className="w-full khub-img-band overflow-hidden bg-[#37455e] h-[320px] lg:h-[520px] mt-8 mb-8">
        <img src={IMAGES.banner} alt="Students learning on K-Hub" className="w-full h-full object-cover" />
      </section>

      {/* What is K-Hub */}
      <section id="what-is-khub" className="w-full py-10 px-5 flex justify-center items-center mb-10 scroll-mt-24">
        <div className="flex justify-center flex-col gap-y-10 items-center w-full">
          <div className="w-full lg:w-[800px] text-center">
            <h2 className="font-Poppins text-[28px] lg:text-[33px] font-semibold text-[#2F327D]">What is K-Hub?</h2>
            <p className="mt-5 font-Poppins text-[#696984]">
              K-Hub is a platform that allows educators to create online classes whereby they can store the course
              materials online; manage assignments, quizzes and exams; monitor due dates; grade results and provide
              students with feedback all in one place.
            </p>
          </div>
          <div className="w-full justify-evenly flex flex-col lg:flex-row gap-x-[60px] items-center">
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
        </div>
      </section>

      {/* Physical classroom */}
      <section className="w-full py-8 px-6 flex flex-col lg:flex-row justify-between items-center gap-x-[50px] gap-y-14 container mx-auto">
        <div className="w-full lg:w-1/2 text-center lg:text-left">
          <h2 className="font-Poppins text-[#2F327D] lg:text-[34px] font-semibold text-[26px] leading-snug">
            Everything you can do in a physical classroom,
            <span className="text-[#00CBB8]"> you can do with K-Hub</span>
          </h2>
          <p className="mt-7 font-Poppins text-lg text-[#696984] leading-[32px]">
            K-Hub’s school management software helps traditional and online schools manage scheduling, attendance,
            payments and virtual classrooms all in one secure cloud-based system.
          </p>
          <Link
            to="/signup"
            className="mt-6 inline-block cursor-pointer font-Poppins font-semibold text-[#49BBBD] hover:text-[#2F327D] transition-colors underline underline-offset-4 decoration-[#49BBBD]/40"
          >
            Learn more
          </Link>
        </div>
        <div className="w-full lg:w-1/2 flex items-center relative group cursor-pointer">
          <div className="w-full h-[320px] sm:h-[420px] lg:h-[440px] rounded-2xl overflow-hidden shadow-lg">
            <img src={IMAGES.teacher} alt="Teacher explaining a lesson" className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300" />
          </div>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <span className="w-16 h-16 rounded-full bg-white/85 shadow-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <IconPlay className="text-[#2F327D] text-3xl translate-x-0.5" />
            </span>
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="container mx-auto px-6 lg:px-12 mt-16">
        <div className="text-center mb-10 fade-in-up">
          <h2 className="font-Poppins text-[26px] lg:text-[32px] font-semibold">
            <span className="text-[#2F327D]">Our </span>
            <span className="text-[#00CBB8]">Services</span>
          </h2>
          <p className="mt-2 font-Poppins text-[#696984]">Two powerful ways to learn — pick what fits you best.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="group relative rounded-3xl overflow-hidden shadow-[var(--khub-shadow-md)] hover:shadow-[var(--khub-shadow-lg)] hover-lift bg-white fade-in-left">
            <img src={IMAGES.zoom} alt="Online learning" className="w-full h-56 sm:h-64 object-cover group-hover:scale-105 transition-transform duration-700" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1b1c30]/95 via-[#1b1c30]/45 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 text-left">
              <span className="text-xs uppercase tracking-widest text-[#00CBB8] font-bold">Online Learning</span>
              <h4 className="text-xl font-bold text-white mt-1">Anytime, Anywhere Access</h4>
              <p className="text-sm text-gray-200 mt-1">
                Stream recorded lessons 24/7 from any device. Free previews available on every course.
              </p>
            </div>
          </div>
          <div className="group relative rounded-3xl overflow-hidden shadow-[var(--khub-shadow-md)] hover:shadow-[var(--khub-shadow-lg)] hover-lift bg-gradient-to-br from-[#5B72EE] via-[#6f5bee] to-[#29B9E7] fade-in-right">
            <div className="w-full h-56 sm:h-64 relative overflow-hidden flex items-center justify-center">
              <div className="absolute inset-0 opacity-25 bg-[radial-gradient(circle_at_30%_30%,white,transparent_50%)]" />
              {[0, 1, 2, 3].map((n) => (
                <div
                  key={n}
                  className={`absolute w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center float-animation shadow-xl`}
                  style={{
                    left: `${18 + n * 17}%`,
                    top: `${n % 2 === 0 ? 28 : 45}%`,
                    animationDelay: `${n * 0.7}s`,
                    zIndex: n === 0 ? 10 : 1,
                    transform: `scale(${n === 0 ? 1.35 : 1})`,
                  }}
                >
                  <MdGroups className={n === 0 ? 'text-white text-xl' : 'text-white/60 text-lg'} />
                </div>
              ))}
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-[#1b1c30]/95 via-[#1b1c30]/60 to-transparent text-left">
              <span className="text-xs uppercase tracking-widest text-white/90 font-bold">Zoom Meetings</span>
              <h4 className="text-xl font-bold text-white mt-1">Individual &amp; Group Live Classes</h4>
              <p className="text-sm text-gray-100 mt-1">
                Book private 1-on-1 coaching or join live group sessions with your teachers over Zoom.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Carousel */}
      <section className="container mx-auto px-6 lg:px-12 mt-16">
        <div className="bg-white rounded-3xl border border-[#2F327D]/8 shadow-[var(--khub-shadow-sm)] p-5">
          <CourseCarousel />
        </div>
      </section>

      <PopularCourses />

      {bundles && bundles.length > 0 && (
        <section className="container mx-auto px-6 lg:px-12 mt-12">
          <h3 className="font-Poppins text-2xl font-semibold mb-5">
            <span className="text-[#2F327D]">Bundles &amp; </span>
            <span className="text-[#00CBB8]">Discounts</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {bundles.map((bundle) => (
              <div key={bundle.id} className="card-futuristic">
                <h4 className="card-title">{bundle.title}</h4>
                <div className="text-sm font-semibold text-[#00CBB8]">{bundle.discount_percent}% off</div>
                <div className="mt-2 text-sm text-[#696984]">
                  Includes {Array.isArray(bundle.course_ids) ? bundle.course_ids.length : 0} courses
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Meeting loop */}
      <section className="container mx-auto px-6 lg:px-12 mt-16">
        <div className="text-center mb-12 fade-in-up">
          <h2 className="font-Poppins text-[26px] lg:text-[32px] font-semibold">
            <span className="text-[#2F327D]">Book a Private Meeting, </span>
            <span className="text-[#00CBB8]">Get Notified Back</span>
          </h2>
          <p className="mt-2 font-Poppins text-[#696984]">A simple three-step loop between you, your teacher and our admin.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
          {MEETING_STEPS.map((s, i) => (
            <div key={s.step} className={`relative text-center fade-in-up ${i < 2 ? 'step-line' : ''}`} style={{ animationDelay: `${i * 0.15}s` }}>
              <div className="w-20 h-20 mx-auto rounded-full bg-white border border-[#2F327D]/15 shadow-[var(--khub-shadow-sm)] flex items-center justify-center text-3xl font-black font-Lexend text-[#00CBB8]">
                {s.step}
              </div>
              <h4 className="mt-4 font-bold text-[#2F327D] font-Poppins">{s.title}</h4>
              <p className="mt-2 text-sm text-[#696984] max-w-xs mx-auto font-Poppins">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <TestimonialsMarquee />
      <Reviews />
      <Faq />
      <Footer />
    </div>
  );
}
