import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchCourses } from '../api/coursesApi';
import { resolveMediaUrl } from '../api/request';
import { fetchCategories } from '../api/categoriesApi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import {
  IconCode,
  IconDatabase,
  IconSmartphone,
  IconCloud,
  IconTool,
  IconClock,
  IconUser,
  IconChevronLeft,
  IconChevronRight,
  IconPlay,
} from '../components/Icons';

const FALLBACK_IMG = '/assets/Rectangle%2033-B4wsBTWo.png';

function CategoryIcon({ name }) {
  const icons = {
    'Web Development': <IconCode />,
    'Data Science': <IconDatabase />,
    'Mobile Development': <IconSmartphone />,
    'Cloud Computing': <IconCloud />,
    DevOps: <IconTool />,
  };
  return icons[name] || <IconCode />;
}

export default function Course() {
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [featuredIdx, setFeaturedIdx] = useState(0);
  const [activeCategory, setActiveCategory] = useState(null);
  const [levelFilter, setLevelFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      const timeout = 10000;
      const withTimeout = (promise) =>
        Promise.race([
          promise,
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeout)),
        ]);
      try {
        const [data, cats] = await withTimeout(Promise.all([fetchCourses(), fetchCategories()]));
        const normalized = (Array.isArray(data) ? data : []).map((c) => ({
          ...c,
          is_featured: !!(c.is_featured || c.isFeatured || c.featured),
          category: c.category_name ? { name: c.category_name, icon: c.category_icon } : c.category || null,
          instructor: c.instructor_name ? { username: c.instructor_name } : c.instructor || null,
          thumbnail: c.thumbnail || c.featured_image || c.cover || c.thumbnail_url || null,
        }));
        setCourses(normalized);
        const matched = (Array.isArray(cats) ? cats : []).filter((cat) =>
          normalized.some((c) => c.category?.name === cat.name),
        );
        const seen = new Set(matched.map((cat) => cat.name));
        normalized.forEach((c) => {
          if (c.category?.name && !seen.has(c.category.name)) {
            matched.push({ id: c.category.name, name: c.category.name, icon: c.category.icon });
            seen.add(c.category.name);
          }
        });
        matched.sort((a, b) => a.name.localeCompare(b.name));
        setCategories(matched);
      } catch (err) {
        console.warn('Course API failed:', err?.message || err);
        setCourses([]);
        setCategories([]);
        setError(err?.message || 'Could not load courses. Please try again later.');
      } finally {
        setLoading(false);
      }
    }
    load();
    const refresh = () => load();
    window.addEventListener('khub:courseCreated', refresh);
    return () => window.removeEventListener('khub:courseCreated', refresh);
  }, []);

  const q = query.trim().toLowerCase();
  const filtered = courses.filter((course) => {
    const matchesCat = !activeCategory || course.category?.name === activeCategory;
    const title = (course.title || '').toLowerCase();
    const desc = (course.description || '').toLowerCase();
    const matchesQuery = !q || title.includes(q) || desc.includes(q);
    const matchesLevel = !levelFilter || String(course.level || '').toLowerCase() === levelFilter.toLowerCase();
    const price = Number(course.discount_price || course.price) || 0;
    const matchesMinPrice = minPrice === '' || price >= Number(minPrice);
    const matchesMaxPrice = maxPrice === '' || price <= Number(maxPrice);
    return matchesCat && matchesQuery && matchesLevel && matchesMinPrice && matchesMaxPrice;
  }).sort((a, b) => {
    if (sortBy === 'price-low') return (Number(a.discount_price || a.price) || 0) - (Number(b.discount_price || b.price) || 0);
    if (sortBy === 'price-high') return (Number(b.discount_price || b.price) || 0) - (Number(a.discount_price || a.price) || 0);
    if (sortBy === 'title') return String(a.title || '').localeCompare(String(b.title || ''));
    return (Date.parse(b.createdAt || b.created_at || 0) || 0) - (Date.parse(a.createdAt || a.created_at || 0) || 0);
  });

  const levels = [...new Set(courses.map((course) => String(course.level || '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  const featuredPool = filtered.filter((course) => course.is_featured);
  const featured = featuredPool.length ? featuredPool : filtered.slice(0, Math.min(3, filtered.length));
  const current = featured.length ? featured[featuredIdx % featured.length] : null;

  const prevFeature = () => {
    setFeaturedIdx((i) => (i - 1 + featured.length) % featured.length);
  };
  const nextFeature = () => {
    setFeaturedIdx((i) => (i + 1) % featured.length);
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-animated">
        <div className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-[420px] pointer-events-none khub-hero-radial opacity-70" aria-hidden="true" />
          <Navbar />
          <div className="container mx-auto px-4 sm:px-6 lg:px-12 pt-32 pb-12">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-[#00CBB8]" />
              <p className="mt-4 text-slate-300 font-Poppins">Loading courses...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-animated">
      <div className="relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[420px] pointer-events-none khub-hero-radial opacity-70" aria-hidden="true" />
        <Navbar />
        <section className="container mx-auto px-4 sm:px-6 lg:px-12 pt-24 pb-12">
          <div className="text-center mb-12 fade-in-up">
            <h1 className="font-Lexend text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight gradient-text mb-4">
              Discover Your Learning Journey
            </h1>
            <p className="text-lg text-slate-300 max-w-2xl mx-auto font-Poppins">
              Choose from our curated selection of courses and start your path to mastery today.
            </p>
          </div>

          {error && (
            <div className="mb-8 max-w-2xl mx-auto rounded-xl border border-amber-300 bg-amber-500/10 px-4 py-3 text-amber-400 text-sm text-center font-medium">
              {error}
            </div>
          )}

          {featured.length > 0 && current && (
            <div className="mb-16 fade-in-up">
              <div className="text-center mb-8">
                <h2 className="font-Poppins text-2xl font-semibold mb-2"><span className="text-white">Featured </span><span className="text-[#00CBB8]">Course</span></h2>
                <p className="text-slate-300 font-Poppins">Handpicked courses to accelerate your learning</p>
              </div>
              <div className="relative max-w-4xl mx-auto">
                <div className="bg-white/[0.06] rounded-2xl border border-white/10 shadow-[var(--khub-shadow-md)] overflow-hidden">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 lg:gap-8 p-4 sm:p-6 lg:p-8">
                    <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-full pulse-glow bg-gradient-to-br from-[#5B72EE] to-[#29B9E7]">
                          <CategoryIcon name={current.category?.name} />
                        </div>
                        <span className="text-sm text-slate-300">{current.category?.name}</span>
                      </div>
                      <h3 className="text-2xl font-bold text-white font-Poppins">{current.title}</h3>
                      <p className="text-slate-300 line-clamp-3">{current.description}</p>
                      <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-sm text-slate-300">
                        <div className="flex items-center gap-2">
                          <IconClock />
                          <span>{current.duration_hours} hours</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <IconUser />
                          <span>{current.instructor?.username}</span>
                        </div>
                        <div className="px-2 py-1 rounded-full glass-morphism text-xs">{current.level}</div>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                          {current.discount_price ? (
                            <div className="flex items-center gap-2">
                              <span className="text-2xl font-bold gradient-text">${current.discount_price}</span>
                              <span className="text-lg text-slate-500 line-through">${current.price}</span>
                            </div>
                          ) : (
                            <span className="text-2xl font-bold gradient-text">${current.price}</span>
                          )}
                        </div>
                        <Link
                          to={`/course/${current.id}`}
                          className="btn-neon inline-flex items-center gap-2 px-4 py-2 text-sm rounded-full font-semibold shadow-md transform hover:scale-105 transition"
                        >
                          <IconPlay className="w-3.5 h-3.5" />
                          Start Learning
                        </Link>
                      </div>
                    </div>
                    <div className="relative">
                      <img
                        src={resolveMediaUrl(current.thumbnail) || FALLBACK_IMG}
                        alt={current.title}
                        className="w-full h-64 object-cover rounded-xl"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = FALLBACK_IMG;
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent rounded-xl" />
                    </div>
                  </div>
                </div>
                {featured.length > 1 && (
                  <div className="flex justify-center gap-4 mt-6">
                    <button
                      onClick={prevFeature}
                      className="p-3 rounded-full bg-white/[0.06] border border-white/15 shadow-sm hover:border-[#00CBB8] transition-colors"
                      aria-label="Previous featured course"
                    >
                      <IconChevronLeft className="text-white text-xl" />
                    </button>
                    <button
                      onClick={nextFeature}
                      className="p-3 rounded-full bg-white/[0.06] border border-white/15 shadow-sm hover:border-[#00CBB8] transition-colors"
                      aria-label="Next featured course"
                    >
                      <IconChevronRight className="text-white text-xl" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="mb-12 space-y-6 fade-in-up">
            <div className="max-w-xl mx-auto">
              <label htmlFor="course-search" className="sr-only">
                Search courses
              </label>
              <input
                id="course-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by title or description…"
                className="khub-input rounded-full"
              />
            </div>
            <div className="mx-auto grid max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="course-level" className="sr-only">Filter by level</label>
                <select id="course-level" value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)} className="khub-input">
                  <option value="">All levels</option>
                  {levels.map((level) => <option key={level} value={level}>{level}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="course-min-price" className="sr-only">Minimum price</label>
                <input id="course-min-price" type="number" min="0" inputMode="decimal" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="Min price" className="khub-input" />
              </div>
              <div>
                <label htmlFor="course-max-price" className="sr-only">Maximum price</label>
                <input id="course-max-price" type="number" min="0" inputMode="decimal" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Max price" className="khub-input" />
              </div>
              <div>
                <label htmlFor="course-sort" className="sr-only">Sort courses</label>
                <select id="course-sort" value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="khub-input">
                  <option value="newest">Newest first</option>
                  <option value="price-low">Price: low to high</option>
                  <option value="price-high">Price: high to low</option>
                  <option value="title">Title: A to Z</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-4">
              <button
                onClick={() => setActiveCategory(null)}
                className={`px-6 py-3 rounded-full transition ${
                  activeCategory === null
                    ? 'btn-neon text-white font-semibold'
                    : 'glass-morphism text-slate-300 hover:bg-white/5'
                }`}
              >
                All Courses
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.name)}
                  className={`px-6 py-3 rounded-full transition flex items-center gap-2 ${
                    activeCategory === cat.name
                      ? 'btn-neon text-white font-semibold'
                      : 'glass-morphism text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {cat.icon ? <span>{cat.icon}</span> : null}
                  {cat.name}
                </button>
              ))}
            </div>
            {(query || activeCategory || levelFilter || minPrice || maxPrice) && (
              <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-slate-300">
                <span aria-live="polite">{filtered.length} course{filtered.length === 1 ? '' : 's'} found</span>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setActiveCategory(null);
                    setLevelFilter('');
                    setMinPrice('');
                    setMaxPrice('');
                    setSortBy('newest');
                  }}
                  className="rounded-full border border-white/20 px-3 py-1 text-[#00CBB8] hover:border-[#00CBB8]"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((course) => (
              <div
                key={course.id}
                className="card-futuristic !p-0 overflow-hidden hover-lift"
              >
                <div className="relative">
                  <img
                    src={resolveMediaUrl(course.thumbnail) || FALLBACK_IMG}
                    alt={course.title}
                    className="w-full h-48 object-cover"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_IMG;
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-[#252641]/85 text-white text-xs backdrop-blur-sm">
                    {course.level}
                  </div>
                </div>
                <div className="p-5 sm:p-6">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-2 rounded-full pulse-glow bg-gradient-to-br from-[#5B72EE] to-[#29B9E7]">
                      <CategoryIcon name={course.category?.name} />
                    </div>
                    <span className="text-sm text-slate-300">{course.category?.name}</span>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2 font-Poppins">{course.title}</h3>
                  <p className="text-slate-300 text-sm mb-4 line-clamp-2">{course.description}</p>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
                      <div className="flex items-center gap-1">
                        <IconClock />
                        <span>{course.duration_hours}h</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <IconUser />
                        <span>{course.instructor?.username}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      {course.discount_price ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xl font-bold gradient-text">${course.discount_price}</span>
                          <span className="text-sm text-slate-500 line-through">${course.price}</span>
                        </div>
                      ) : (
                        <span className="text-xl font-bold gradient-text">${course.price}</span>
                      )}
                    </div>
                    <Link
                      to={`/course/${course.id}`}
                      className="btn-neon inline-flex items-center gap-2 px-4 py-2 rounded-full text-white font-semibold text-sm hover:shadow-lg transition"
                    >
                      <IconPlay />
                      View
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="text-center py-12">
              <div className="text-slate-300 text-lg font-Poppins">No courses match your filters.</div>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory(null);
                  setQuery('');
                }}
                className="mt-4 btn-neon px-6 py-3 rounded-full font-semibold"
              >
                Clear filters
              </button>
            </div>
          )}
        </section>
      </div>
      <Footer />
    </div>
  );
}