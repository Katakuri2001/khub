import { useEffect, useState, useRef } from 'react';
import { getR2Url } from '../api/request';
import { fetchUploads } from '../api/uploadsApi';

export default function R2VideoPlayer({ uploadKey = null, uploadId = null, onClose = null, className = '' }) {
  const [src, setSrc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const videoRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        if (uploadKey) {
          if (cancelled) return;
          setSrc(getR2Url(uploadKey));
          return;
        }
        if (uploadId) {
          const uploads = await fetchUploads();
          const match = (uploads || []).find((u) => String(u.id) === String(uploadId) || String(u.key) === String(uploadId));
          if (match) {
            const key = match.key || match.url?.split('/r2/').pop();
            if (key) {
              if (!cancelled) setSrc(getR2Url(key));
              return;
            }
          }
          throw new Error('Upload not found');
        }
        throw new Error('No uploadKey or uploadId provided');
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load video');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [uploadKey, uploadId]);

  useEffect(() => {
    if (src && videoRef.current) {
      videoRef.current.pause();
      videoRef.current.load();
      const playPromise = videoRef.current.play();
      if (playPromise && playPromise.catch) playPromise.catch(() => {});
    }
  }, [src]);

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-black/70 m-sheet-backdrop ${className}`}>
      <div className="w-full max-w-4xl mx-4 bg-[#0b0b0b] rounded-lg overflow-hidden shadow-lg m-sheet-on-mobile">
        <div className="flex items-center justify-between p-3 bg-[#0f1720]">
          <div className="text-white font-semibold">Video Player</div>
          <div className="flex items-center gap-2">
            {src && (
              <a className="text-sm text-sky-300 hover:underline" href={src} target="_blank" rel="noreferrer">
                Open in new tab
              </a>
            )}
            <button
              className="text-white bg-red-600 px-3 py-1 rounded"
              onClick={() => onClose && onClose()}
            >
              Close
            </button>
          </div>
        </div>
        <div className="p-4 bg-black">
          {loading && <div className="text-white">Loading video...</div>}
          {error && <div className="text-red-400">{error}</div>}
          {!loading && !error && src && (
            <video ref={videoRef} controls className="w-full h-[480px] bg-black">
              <source src={src} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          )}
        </div>
      </div>
    </div>
  );
}