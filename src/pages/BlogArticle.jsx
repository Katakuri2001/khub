import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchPost } from '../api/blogApi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { resolveMediaUrl } from '../api/request';

export default function BlogArticle() {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchPost(id)
      .then((data) => {
        if (active) setPost(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Could not load this article.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!post) return undefined;
    const previousTitle = document.title;
    document.title = `${post.title} | K-Hub`;
    return () => {
      document.title = previousTitle;
    };
  }, [post]);

  return (
    <div className="min-h-screen bg-animated text-white">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-16">
        <Link to="/Blog" className="text-sm font-medium text-[#00CBB8] hover:text-white">← Back to insights</Link>
        {loading ? (
          <p role="status" className="py-20 text-center text-slate-300">Loading article...</p>
        ) : error ? (
          <section role="alert" className="mt-8 rounded-2xl border border-red-400/30 bg-red-500/10 p-6">
            <h1 className="text-xl font-semibold">Article unavailable</h1>
            <p className="mt-2 text-red-100">{error}</p>
          </section>
        ) : post ? (
          <article className="mt-8">
            {post.cover && (
              <img src={resolveMediaUrl(post.cover)} alt="" className="mb-8 max-h-[28rem] w-full rounded-2xl object-cover" />
            )}
            <p className="text-sm text-slate-400">
              {post.author_name || post.author || 'K-Hub'}
              {post.created_at && <> · <time dateTime={post.created_at}>{new Date(post.created_at).toLocaleDateString()}</time></>}
            </p>
            <h1 className="mt-3 font-Lexend text-3xl font-bold leading-tight sm:text-5xl">{post.title}</h1>
            {post.excerpt && <p className="mt-5 text-lg leading-relaxed text-slate-300">{post.excerpt}</p>}
            <div className="mt-8 whitespace-pre-wrap break-words border-t border-white/10 pt-8 font-Poppins leading-8 text-slate-200">
              {post.content || 'The full article content is not available yet.'}
            </div>
          </article>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
