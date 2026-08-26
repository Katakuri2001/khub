import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getSetting } from '../api/settingsApi';
import { IconPlus } from './Icons';

const DEFAULT_FAQS = [
  {
    id: 1,
    question: 'How do I enroll in a course?',
    answer:
      'Browse our course catalog, select the course you are interested in, and click Enroll. You will be guided through the payment process and gain access once your payment is verified.',
  },
  {
    id: 2,
    question: 'Can I access courses offline?',
    answer:
      'Courses require an internet connection to stream video content. Downloadable lesson materials are available on selected courses.',
  },
  {
    id: 3,
    question: 'What payment methods do you accept?',
    answer:
      'We accept KBZPay, Wave Money, CB Pay and bank transfer. Every payment is manually verified by our team before access is granted.',
  },
  {
    id: 4,
    question: 'Do I get a certificate?',
    answer:
      'Yes — upon completing a course you receive a K-Hub completion certificate you can share with employers.',
  },
  {
    id: 5,
    question: 'How long do I have access to a course?',
    answer:
      'Forever. One subscription gives you lifetime access to that course, including future updates from the teacher.',
  },
];

export function ContactSupportButton({ className = '' }) {
  return (
    <Link
      to="/support"
      className={`khub-pill-dark px-6 py-3 text-sm font-Poppins ${className}`}
    >
      Contact Support
    </Link>
  );
}

export function ViewHelpButton({ className = '' }) {
  return (
    <Link
      to="/help"
      className={`khub-pill-outline px-6 py-3 text-sm font-Poppins ${className}`}
    >
      View Help Center
    </Link>
  );
}

export default function Faq() {
  const [items, setItems] = useState(DEFAULT_FAQS);
  const [loading, setLoading] = useState(true);
  const [openIdx, setOpenIdx] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await getSetting('faqs');
        if (alive && Array.isArray(data) && data.length > 0) {
          setItems(
            data
              .filter((f) => f && f.question && f.answer)
              .map((f, i) => ({ id: f.id ?? i, question: f.question, answer: f.answer })),
          );
        }
      } catch {
        /* keep defaults */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const toggle = (idx) => setOpenIdx((d) => (d === idx ? null : idx));

  return (
    <section className="container mx-auto px-4 sm:px-6 lg:px-12 mt-16 mb-8">
      <div className="max-w-3xl mx-auto text-center mb-10 fade-in-up">
        <span className="inline-block text-xs font-bold uppercase tracking-[0.25em] text-[#00CBB8] font-Poppins">FAQ</span>
        <h2 className="mt-3 font-Lexend text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
          Frequently Asked <span className="gradient-text">Questions</span>
        </h2>
        <p className="mt-3 text-slate-400 font-Poppins">
          Quick answers about courses, payments and access.
        </p>
      </div>

      {loading ? (
        <div className="max-w-3xl mx-auto space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 rounded-2xl bg-white/[0.04] border border-white/10 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-3">
          {items.map((faq, idx) => {
            const open = openIdx === idx;
            return (
              <div
                key={faq.id}
                className={`rounded-2xl border transition-all duration-300 overflow-hidden ${
                  open
                    ? 'bg-[#00CBB8]/[0.07] border-[#00CBB8]/40 shadow-[0_0_30px_rgba(0,203,184,0.08)]'
                    : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                }`}
              >
                <button
                  onClick={() => toggle(idx)}
                  aria-expanded={open}
                  className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left"
                >
                  <span className={`font-Poppins font-semibold text-sm sm:text-base ${open ? 'text-[#00CBB8]' : 'text-white'}`}>
                    {faq.question}
                  </span>
                  <span
                    className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-all duration-300 ${
                      open ? 'bg-[#00CBB8] text-[#06202b] rotate-45' : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    <IconPlus className="text-sm" />
                  </span>
                </button>
                <div className={`grid transition-all duration-300 ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                  <div className="overflow-hidden">
                    <p className="px-5 sm:px-6 pb-5 text-slate-300 text-sm leading-relaxed font-Poppins">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="text-center mt-10">
        <p className="text-slate-400 mb-4 text-sm font-Poppins">Still have questions? We&apos;re here to help.</p>
        <div className="flex justify-center gap-3 flex-wrap">
          <ContactSupportButton />
          <ViewHelpButton />
        </div>
      </div>
    </section>
  );
}
