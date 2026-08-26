import { useEffect, useState } from 'react';
import { fetchReviews } from '../api/reviewsApi';
import { IconStar } from './Icons';

const FALLBACK = [
  { id: 'f1', username: 'Thiri A.', rating: 5, comment: 'The animations and course quality are out of this world. Learned AutoCAD faster than I imagined.' },
  { id: 'f2', username: 'Ko Min', rating: 5, comment: '2-time payment made it easy to start. Admin approved my access within hours.' },
  { id: 'f3', username: 'Su Su', rating: 5, comment: 'Zoom 1-on-1 sessions with my teacher were incredibly personal and helpful.' },
  { id: 'f4', username: 'Aung Kyaw', rating: 5, comment: 'Finally a Myanmar platform that feels world-class. The dashboard is beautiful.' },
  { id: 'f5', username: 'Hnin Yu', rating: 5, comment: 'Free preview lessons let me try before paying. Totally worth it.' },
  { id: 'f6', username: 'Zaw Zaw', rating: 5, comment: 'Progress tracking keeps me motivated every single day.' },
];

function Stars({ count = 5 }) {
  return (
    <div className="flex gap-0.5 text-yellow-400">
      {Array.from({ length: count }).map((_, i) => (
        <IconStar key={i} className="text-sm" />
      ))}
    </div>
  );
}

export default function TestimonialsMarquee() {
  const [items, setItems] = useState(FALLBACK);

  useEffect(() => {
    let alive = true;
    fetchReviews()
      .then((data) => {
        if (!alive) return;
        const list = Array.isArray(data) ? data : [];
        if (list.length >= 3) {
          setItems(
            list.slice(0, 12).map((r) => ({
              id: r.id,
              username: r.username || r.userEmail || 'Student',
              rating: Math.min(5, Math.max(1, Number(r.rating) || 5)),
              comment: r.comment,
            })),
          );
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const doubled = [...items, ...items];

  return (
    <section className="container mx-auto px-6 lg:px-12 mt-16 mb-8">
      <div className="text-center mb-10 fade-in-up">
        <h2 className="font-Poppins text-[26px] lg:text-[32px] font-bold"><span className="text-[#2F327D]">Loved by </span><span className="text-[#00CBB8]">Students</span></h2>
        <p className="text-[#696984] mt-3 text-lg font-Poppins">Real 5-star experiences from our learning community</p>
      </div>
      <div className="marquee-container py-4">
        <div className="marquee-track">
          {doubled.map((t, i) => (
            <div
              key={`${t.id}-${i}`}
              className="w-[320px] flex-shrink-0 bg-white rounded-2xl p-6 border border-[#2F327D]/10 shadow-[var(--khub-shadow-sm)] hover:border-[#00CBB8]/50 transition-colors"
            >
              <Stars count={Number(t.rating) || 5} />
              <p className="text-[#696984] mt-3 text-sm leading-relaxed line-clamp-3 font-Poppins">“{t.comment}”</p>
              <div className="mt-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#5B72EE] to-[#29B9E7] flex items-center justify-center text-white font-bold text-sm">
                  {String(t.username || 'S').charAt(0).toUpperCase()}
                </div>
                <span className="text-[#2F327D] text-sm font-medium">{t.username}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
