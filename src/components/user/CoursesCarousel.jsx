import React, { useEffect, useState, useRef } from 'react';
import { listCourses } from '../../api/coursesApi';

function shuffleArray(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const GRADIENTS = [
  'linear-gradient(90deg,#ff7e5f,#feb47b)',
  'linear-gradient(90deg,#6a11cb,#2575fc)',
  'linear-gradient(90deg,#00c6ff,#0072ff)',
  'linear-gradient(90deg,#ff512f,#dd2476)',
  'linear-gradient(90deg,#ffb6c1,#ff69b4)',
  'linear-gradient(90deg,#ff9a8b,#ffc3a0)',
  'linear-gradient(90deg,#a1c4fd,#c2e9fb)',
  'linear-gradient(90deg,#fbc2eb,#a18cd1)',
  'linear-gradient(90deg,#84fab0,#8fd3f4)'
];

export default function CoursesCarousel({ limit = 8, interval = 5000, category = null }) {
  const [courses, setCourses] = useState([]);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    listCourses()
      .then((data) => {
        if (!mounted) return;
        if (!Array.isArray(data)) return setCourses([]);
        let rows = data || [];
        if (category) {
          rows = rows.filter((r) => (r.category && String(r.category).toLowerCase().includes(String(category).toLowerCase())) || (r.title && String(r.title).toLowerCase().includes(String(category).toLowerCase())));
        }
        const randomized = shuffleArray(rows).slice(0, limit);
        setCourses(randomized);
      })
      .catch(() => {
        if (mounted) setCourses([]);
      });

    return () => { mounted = false; };
  }, [limit]);

  // rotate array every `interval` ms to simulate sliding sequence
  useEffect(() => {
    function start() {
      if (timerRef.current) clearInterval(timerRef.current);
      if (!courses || courses.length === 0) return;
      timerRef.current = setInterval(() => {
        setCourses((prev) => {
          if (!prev || prev.length <= 1) return prev;
          const next = prev.slice();
          next.push(next.shift());
          return next;
        });
      }, interval);
    }

    if (!paused) start();
    return () => clearInterval(timerRef.current);
  }, [courses.length, interval, paused]);

  if (!courses || courses.length === 0) {
    return (
      <div className="w-full flex items-center justify-center p-6">
        <div className="text-center bg-white/5 border border-white/10 p-6 rounded-md shadow-sm max-w-md">
          <div className="text-lg font-semibold text-gray-200">No courses available</div>
          <div className="text-sm text-gray-400 mt-2">Check back later or add some courses.</div>
        </div>
      </div>
    );
  }

  const width = 320;
  const height = 180;
  const quantity = courses.length;
  const totalDuration = interval * quantity; // ms

  return (
    <div className="w-full flex flex-col items-center">
      <div
        className="slider w-full max-w-5xl"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        style={{
          '--width': `${width}px`,
          '--height': `${height}px`,
          '--quantity': quantity,
          '--duration': `${totalDuration}ms`
        }}
      >
        <style>{`
          .slider { --width: 320px; --height: 180px; }
          .slider { height: var(--height); overflow: hidden; mask-image: linear-gradient(to right, transparent, #000 8% 92%, transparent); }
          .slider .list { display: block; position: relative; width: 100%; height: var(--height); }
          .slider .list .item { width: var(--width); height: var(--height); position: absolute; left: 100%; animation: autoRun var(--duration) linear infinite; transition: filter 0.3s; animation-delay: calc((var(--duration) / var(--quantity)) * (var(--position) - 1) - var(--duration)) !important; }
          .slider .list .item .card { width: 100%; height: 100%; padding: 16px; border-radius: 12px; box-shadow: 0 8px 20px rgba(0,0,0,0.35); color: white; display:flex; flex-direction:column; justify-content:center; }
          .slider .list .item img { width: 100%; height: 100%; object-fit:cover; border-radius: 12px; }
          @keyframes autoRun { from { left: 100%; } to { left: calc(var(--width) * -1); } }
          .slider:hover .item { animation-play-state: paused !important; filter: grayscale(1); }
          .slider .item:hover { filter: grayscale(0); }
          .indicators { display:flex; gap:8px; justify-content:center; margin-top:12px; }
        `}</style>

        <div className="list">
          {courses.map((c, i) => (
            <div className="item" key={c.id || c._id || i} style={{ '--position': i + 1 }}>
              <div className="card" style={{ background: GRADIENTS[i % GRADIENTS.length] }}>
                <div className="flex items-center gap-4">
                  <div className="w-28 h-20 rounded overflow-hidden flex-shrink-0">
                    {c.cover ? <img src={c.cover} alt={c.title} /> : <div className="w-full h-full bg-black/20 flex items-center justify-center text-gray-200">No Image</div>}
                  </div>
                  <div className="flex-1">
                    <div className="text-lg font-semibold">{c.title}</div>
                    <div className="text-sm opacity-90 mt-1">{c.description ? (c.description.length > 120 ? c.description.slice(0, 117) + '...' : c.description) : 'No description'}</div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="text-sm font-bold">{c.price ? `$ ${c.price}` : 'Free'}</div>
                      <div className="text-sm opacity-80">{c.parts ? `${c.parts} parts` : ''}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="indicators">
        {courses.map((_, i) => (
          <div key={i} className="w-2 h-2 rounded-full bg-white/30" />
        ))}
      </div>
    </div>
  );
}
