import { useEffect, useRef, useState } from 'react';
import { fetchCourses } from '../api/coursesApi';
import { resolveMediaUrl } from '../api/request';

const GRADIENTS = [
  'linear-gradient(135deg,#00CBB8,#3b82f6)',
  'linear-gradient(135deg,#29B9E7,#2563eb)',
  'linear-gradient(135deg,#0ea5e9,#1d4ed8)',
  'linear-gradient(135deg,#00CBB8,#1e40af)',
  'linear-gradient(135deg,#0891b2,#1e3a8a)',
  'linear-gradient(135deg,#3b82f6,#00CBB8)',
  'linear-gradient(135deg,#2563eb,#29B9E7)',
  'linear-gradient(135deg,#1d4ed8,#0ea5e9)',
  'linear-gradient(135deg,#0e7490,#1e3a8a)',
  'linear-gradient(135deg,#29B9E7,#0891b2)',
  'linear-gradient(135deg,#00CBB8,#0ea5e9)',
  'linear-gradient(135deg,#3b82f6,#29B9E7)',
];

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function CourseCarousel({ limit = 8, interval = 5000, category = null }) {
  const [items, setItems] = useState([]);
  const [hovered, setHovered] = useState(false);
  const timerRef = useRef(null);

  const filterByCategory = (list) => {
    let filtered = list || [];
    if (category) {
      filtered = filtered.filter(
        (c) =>
          (c.category && String(c.category).toLowerCase().includes(String(category).toLowerCase())) ||
          (c.title && String(c.title).toLowerCase().includes(String(category).toLowerCase())),
      );
    }
    return shuffle(filtered).slice(0, limit);
  };

  useEffect(() => {
    let alive = true;
    fetchCourses()
      .then((data) => {
        if (!alive) return;
        if (!Array.isArray(data)) return setItems([]);
        setItems(filterByCategory(data));
      })
      .catch(() => {
        if (alive) setItems([]);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limit, category]);

  useEffect(() => {
    const refresh = () => {
      fetchCourses()
        .then((data) => {
          if (!Array.isArray(data)) return setItems([]);
          setItems(filterByCategory(data));
        })
        .catch(() => setItems([]));
    };
    window.addEventListener('khub:courseCreated', refresh);
    return () => window.removeEventListener('khub:courseCreated', refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, limit]);

  useEffect(() => {
    if (hovered) return;
    if (!items || items.length === 0) return;
    timerRef.current = setInterval(() => {
      setItems((prev) => {
        if (!prev || prev.length <= 1) return prev;
        const next = prev.slice();
        next.push(next.shift());
        return next;
      });
    }, interval);
    return () => clearInterval(timerRef.current);
  }, [items.length, interval, hovered]);

  if (!items || items.length === 0) {
    return (
      <div className="w-full flex items-center justify-center p-6">
        <div className="text-center bg-white/[0.05] border border-white/10 p-6 rounded-2xl max-w-md">
          <div className="text-lg font-semibold text-white">No courses available</div>
          <div className="text-sm text-slate-300 mt-2">Check back later or add some courses.</div>
        </div>
      </div>
    );
  }

  const width = 320;
  const height = 180;
  const duration = interval * items.length;

  return (
    <div className="w-full flex flex-col items-center">
      <div
        className="slider w-full max-w-5xl"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{ '--width': `${width}px`, '--height': `${height}px`, '--quantity': items.length, '--duration': `${duration}ms` }}
      >
        <style>{`
          .slider { --width: 320px; --height: 180px; }
          .slider { height: var(--height); overflow: hidden; mask-image: linear-gradient(to right, transparent, #000 8% 92%, transparent); }
          .slider .list { display: block; position: relative; width: 100%; height: var(--height); }
          .slider .list .item { width: var(--width); height: var(--height); position: absolute; left: 100%; animation: autoRun var(--duration) linear infinite; transition: filter 0.3s; animation-delay: calc((var(--duration) / var(--quantity)) * (var(--position) - 1) - var(--duration)) !important; }
          .slider .list .item .card { width: 100%; height: 100%; padding: 16px; border-radius: 12px; box-shadow: 0 8px 20px rgba(0,0,0,0.35); color: white; display:flex; flex-direction:column; justify-content:center; backdrop-filter: blur(10px); }
          .slider .list .item img { width: 100%; height: 100%; object-fit:cover; border-radius: 12px; transition: transform 0.3s ease; }
          .slider .list .item:hover img { transform: scale(1.05); }
          @keyframes autoRun { from { left: 100%; } to { left: calc(var(--width) * -1); } }
          .slider:hover .item { animation-play-state: paused !important; filter: grayscale(1); }
          .slider .item:hover { filter: grayscale(0); }
          .indicators { display:flex; gap:8px; justify-content:center; margin-top:12px; }
        `}</style>
        <div className="list">
          {items.map((course, index) => (
            <div key={course.id || course._id || index} className="item" style={{ '--position': index + 1 }}>
              <div className="card" style={{ background: GRADIENTS[index % GRADIENTS.length] }}>
                <div className="flex items-center gap-4">
                  <div className="w-28 h-20 rounded overflow-hidden flex-shrink-0">
                    {resolveMediaUrl(course.cover) ? (
                      <img src={resolveMediaUrl(course.cover)} alt={course.title} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-black/20 flex items-center justify-center text-gray-200">No Image</div>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="text-lg font-semibold">{course.title}</div>
                    <div className="text-sm opacity-90 mt-1">
                      {course.description
                        ? course.description.length > 120
                          ? course.description.slice(0, 117) + '...'
                          : course.description
                        : 'No description'}
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="text-sm font-bold">{course.price ? `$ ${course.price}` : 'Free'}</div>
                      <div className="text-sm opacity-80">{course.parts ? `${course.parts} parts` : ''}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
        <div className="indicators">
          {items.map((course, index) => (
            <div key={index} className="w-2 h-2 rounded-full bg-[#2F327D]/20" />
          ))}
        </div>
    </div>
  );
}