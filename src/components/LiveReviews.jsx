import { Link } from 'react-router-dom';
import useLiveReviews from '../hooks/useLiveReviews';
import { IconStar } from './Icons';

function Stars({ count = 5 }) {
  return (
    <div className="flex gap-0.5 text-amber-400" aria-label={`${count} out of 5 stars`}>
      {Array.from({ length: Math.min(5, Math.max(1, Number(count) || 5)) }).map((_, i) => (
        <IconStar key={i} className="text-xs" />
      ))}
    </div>
  );
}

function ReviewCard({ review, index }) {
  const name = review.username || review.userEmail || 'Student';
  return (
    <article
      className="reveal-card group relative rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-sm p-5 sm:p-6 flex flex-col hover:border-[#00CBB8]/40 hover:-translate-y-1 transition-all duration-300 min-w-[260px] sm:min-w-0"
      style={{ animationDelay: `${Math.min(index * 90, 720)}ms` }}
    >
      <div className="flex items-center justify-between gap-3">
        <Stars count={review.rating} />
        <span
          className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${
            review.rating >= 4 ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-400 bg-white/5'
          }`}
        >
          Verified
        </span>
      </div>
      <p className="mt-3 text-slate-300 text-sm leading-relaxed line-clamp-4 font-Poppins flex-1">
        “{review.comment}”
      </p>
      <div className="mt-4 pt-3 border-t border-white/8 flex items-center gap-3">
        <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#00CBB8] to-[#5B72EE] flex items-center justify-center text-white text-xs font-bold">
          {String(name).charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="text-white text-xs font-semibold truncate">{name}</p>
          <p className="text-slate-500 text-[10px]">
            {review.createdAt || review.created_at
              ? new Date(review.createdAt || review.created_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : 'Recently'}
          </p>
        </div>
      </div>
    </article>
  );
}

export default function LiveReviews() {
  const { reviews, live } = useLiveReviews(12);

  if (reviews.length === 0) return null;

  const avg =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length
      : null;

  return (
    <section className="container mx-auto px-4 sm:px-6 lg:px-12 mt-16 mb-8">
      <div className="max-w-3xl mx-auto text-center mb-9 fade-in-up">
        <div className="flex items-center justify-center gap-2 mb-3">
          <span className={`relative inline-flex w-2 h-2 rounded-full ${live ? 'bg-emerald-400' : 'bg-slate-500'}`}>
            {live && <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" />}
          </span>
          <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-slate-400 font-Poppins">
            {live ? 'Live from the database' : 'Student Reviews'}
          </span>
        </div>
        <h2 className="font-Lexend text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
          Loved by <span className="gradient-text">Students</span>
        </h2>
        <p className="mt-3 text-slate-400 font-Poppins text-sm sm:text-base">
          Real reviews, updated in real time.
          {avg != null && (
            <>
              {' '}Average rating{' '}
              <span className="text-[#00CBB8] font-semibold">{avg.toFixed(1)}</span> from{' '}
              <span className="text-white font-semibold">{reviews.length}</span> reviewers.
            </>
          )}
        </p>
      </div>

      {reviews.length === 0 ? (
        <div className="max-w-xl mx-auto text-center rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10">
          <p className="text-slate-300 font-Poppins">No reviews yet — be the first to share your experience.</p>
          <Link to="/Course" className="khub-pill-outline inline-flex mt-5 px-6 py-2.5 text-sm font-Poppins">
            Browse Courses
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {reviews.slice(0, 8).map((review, index) => (
            <ReviewCard key={review.id ?? index} review={review} index={index} />
          ))}
        </div>
      )}

      {/* overflow-safe marquee for remaining reviews on wide screens */}
      {reviews.length > 8 && (
        <div className="marquee-container mt-6 hidden lg:block" aria-hidden="true">
          <div className="marquee-track">
            {[...reviews.slice(8), ...reviews].map((review, i) => (
              <div
                key={`${review.id}-${i}`}
                className="w-[300px] shrink-0 rounded-2xl border border-white/10 bg-white/[0.03] p-4 mr-5"
              >
                <Stars count={review.rating} />
                <p className="mt-2 text-slate-400 text-xs leading-relaxed line-clamp-2 font-Poppins">“{review.comment}”</p>
                <p className="mt-2 text-white/70 text-[11px] font-medium">{review.username || review.userEmail}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
