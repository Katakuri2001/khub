import { useState } from 'react';
import { IconStar } from '../Icons';

export default function BookmarkToggle({ lessonId, isBookmarked, onToggle }) {
  const [saving, setSaving] = useState(false);

  const handleClick = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onToggle(!isBookmarked, lessonId);
    } catch (err) {
      console.error('Failed to toggle bookmark', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={saving}
      className={`p-2 rounded-full transition-all ${
        isBookmarked
          ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
          : 'bg-white/5 text-white/40 border border-white/10'
      } hover:bg-white/10`}
      title={isBookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
      aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
    >
      <IconStar className="w-5 h-5" />
      <span className="sr-only">{isBookmarked ? 'Bookmarked' : 'Bookmark lesson'}</span>
    </button>
  );
}
