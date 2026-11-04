import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchPosts } from '../api/blogApi';
import Navbar from '../components/Navbar';

// Email subscription is temporarily hidden. Flip to true to re-enable the
// "Subscribe" section in the blog sidebar without touching its markup.
const ENABLE_EMAIL_SUBSCRIBE = false;

export default function Blog() {
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState('');
  const [page, setPage] = useState(1);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const perPage = 3;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchPosts()
      .then((data) => {
        if (alive) setPosts(data || []);
      })
      .catch((err) => {
        console.error(err);
        if (alive) setError(err.message);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const list = Array.isArray(posts) ? posts : posts && Array.isArray(posts.results) ? posts.results : [];

  const tags = [
    ...new Set(
      list.reduce((acc, post) => {
        (post.tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .forEach((t) => acc.push(t));
        return acc;
      }, []),
    ),
  ];

  const filtered = list.filter((post) => {
    const q = search.trim().toLowerCase();
    if (activeTag && !(post.tags || '').split(',').map((t) => t.trim()).includes(activeTag)) return false;
    if (q) return (post.title + ' ' + (post.excerpt || '') + ' ' + (post.author_name || '')).toLowerCase().includes(q);
    return true;
  });

  const totalPages = Math.ceil(filtered.length / perPage);
  const current = Math.min(page, Math.max(totalPages, 1));
  const currentPosts = filtered.slice((current - 1) * perPage, current * perPage);

  useEffect(() => {
    setPage(1);
  }, [search, activeTag, list.length]);

  return (
    <div className="min-h-screen bg-animated py-8 sm:py-12 lg:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-12">
        <Navbar />
        <header className="mb-10">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight font-Lexend">
                Knowledge Hub mm — Insights
              </h1>
              <p className="mt-2 text-slate-300 max-w-xl font-Poppins">
                Articles, tutorials and product updates — designed with a modern, futuristic look.
              </p>
            </div>
            <div className="hidden md:block text-right">
              <span className="text-sm text-slate-300">Stay updated</span>
              <div className="mt-2 flex items-center gap-3">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search articles..."
                  className="khub-input !w-auto rounded-full"
                />
                <button
                  onClick={() => setSearch('')}
                  className="px-3 py-2 rounded-full bg-transparent border border-[#49BBBD] text-[#49BBBD] hover:bg-[#49BBBD] hover:text-white transition-colors"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => setActiveTag('')}
              className={`px-3 py-1 rounded-full text-sm ${
                activeTag === '' ? 'btn-neon text-white' : 'bg-transparent border border-white/15 text-slate-300 hover:border-[#00CBB8]'
              }`}
            >
              All
            </button>
            {tags.map((tag) => (
              <button
                key={tag}
                onClick={() => setActiveTag(activeTag === tag ? '' : tag)}
                className={`px-3 py-1 rounded-full text-sm ${
                  activeTag === tag
                    ? 'btn-neon text-white'
                    : 'bg-transparent border border-white/15 text-slate-300 hover:border-[#00CBB8]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </header>

        {loading && (
          <div className="text-center py-16 text-slate-300 font-Poppins">
            <div className="animate-spin w-8 h-8 border-2 border-[#00CBB8] border-t-transparent rounded-full mx-auto mb-4" />
            Loading articles...
          </div>
        )}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-red-600 mb-6">
            Failed to load articles: {error}
          </div>
        )}

        <main className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <section className="md:col-span-2 space-y-6">
            {currentPosts.map((post) => (
              <article
                key={post.id}
                className="group bg-white/[0.06] border border-white/10 shadow-[var(--khub-shadow-sm)] rounded-2xl p-4 sm:p-6 hover:border-[#00CBB8]/50 hover:shadow-[var(--khub-shadow-lg)] transition"
              >
                <div className="flex flex-col sm:flex-row items-start justify-between">
                  <div className="min-w-0">
                    <h2 className="text-2xl font-semibold text-white group-hover:text-[#00CBB8] font-Poppins">
                      <Link to={`/blog/${post.id}`}>{post.title}</Link>
                    </h2>
                    <p className="mt-2 text-slate-300">{post.excerpt}</p>
                    <div className="mt-4 flex items-center gap-3 text-sm text-slate-400">
                      <span>{post.author_name || post.author || 'Admin'}</span>
                      <span>•</span>
                      <time>{post.created_at ? new Date(post.created_at).toLocaleDateString() : ''}</time>
                    </div>
                  </div>
                  <div className="ml-0 mt-4 sm:ml-4 sm:mt-0 flex-shrink-0">
                    <div className="w-28 h-20 rounded-lg bg-gradient-to-tr from-[#eef1f7] to-[#e2e8f0] border border-white/10 flex items-center justify-center text-xs text-slate-300">
                      {(post.tags || '').split(',')[0] || ''}
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button className="px-3 py-1 text-sm rounded-full text-slate-300">Read</button>
                    <button className="px-3 py-1 text-sm rounded-full text-slate-300">Save</button>
                  </div>
                  <Link to={`/blog/${post.id}`} className="text-sm text-[#00CBB8]">
                    Read more →
                  </Link>
                </div>
              </article>
            ))}
            {filtered.length === 0 && !loading && (
              <div className="bg-white/[0.06] border border-white/10 rounded-2xl p-6 text-slate-300">No articles found.</div>
            )}
            {totalPages > 1 && (
              <div className="flex justify-center mt-6">
                <nav className="inline-flex bg-white/5 border border-white/10 rounded-full p-1 items-center gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={current === 1}
                    className="px-3 py-1 text-[#49BBBD] rounded-full disabled:opacity-40"
                  >
                    Prev
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      onClick={() => setPage(n)}
                      className={`px-3 py-1 rounded-full mx-0.5 ${
                        n === current
                          ? 'btn-neon text-white'
                          : 'text-slate-300'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={current === totalPages}
                    className="px-3 py-1 text-[#49BBBD] rounded-full disabled:opacity-40"
                  >
                    Next
                  </button>
                </nav>
              </div>
            )}
          </section>

          <aside className="space-y-6">
            <div className="bg-white/[0.06] border border-white/10 rounded-2xl p-4">
              <h3 className="text-lg font-semibold text-white mb-3 font-Poppins">About Knowledge Hub mm</h3>
              <p className="text-slate-300 text-sm">
                Knowledge Hub mm is a learning platform with modern courses, curated content, and a care-driven
                support team.
              </p>
            </div>
            <div className="bg-white/[0.06] border border-white/10 rounded-2xl p-4">
              <h4 className="text-sm font-semibold text-white mb-2 font-Poppins">Popular Tags</h4>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setActiveTag(tag)}
                    className="px-3 py-1 bg-white/[0.05] border border-white/10 rounded-full text-slate-300 hover:border-[#00CBB8] hover:text-[#00CBB8] transition-colors text-sm"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
            {ENABLE_EMAIL_SUBSCRIBE && (
            <div className="bg-white/[0.06] border border-white/10 rounded-2xl p-4">
              <h4 className="text-sm font-semibold text-white mb-2 font-Poppins">Subscribe</h4>
              <p className="text-slate-300 text-sm mb-3">Get the latest articles via email.</p>
              <div className="flex gap-2">
                <input
                  placeholder="you@domain.com"
                  className="flex-1 px-3 py-2 rounded-lg khub-input"
                />
                <button className="px-3 py-2 btn-neon rounded-lg">
                  Join
                </button>
              </div>
            </div>
            )}
          </aside>
        </main>
      </div>
    </div>
  );
}