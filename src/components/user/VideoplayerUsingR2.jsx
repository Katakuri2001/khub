import React, { useEffect, useRef, useState } from 'react';
import { getApiOrigin } from '../../config.js';
import { listUploads } from '../../api/uploadApi.js';

export default function VideoplayerUsingR2({ uploadKey = null, uploadId = null, onClose = null, className = '' }) {
  const [videoSrc, setVideoSrc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const videoRef = useRef(null);

  const API_BASE = getApiOrigin();
  const origin = API_BASE.replace(/\/$/, '');

  useEffect(() => {
    let cancelled = false;
    async function resolveSource() {
      setLoading(true);
      setError(null);
      try {
        if (uploadKey) {
          const src = `${origin}/r2/${encodeURIComponent(uploadKey)}`;
          if (!cancelled) setVideoSrc(src);
          return;
        }

        if (uploadId) {
          // try to find the upload by id using the uploads API
          const uploads = await listUploads();
          const found = uploads.find(u => String(u.id) === String(uploadId) || String(u.key) === String(uploadId));
          if (found) {
            const k = found.key || found.url?.split('/r2/').pop();
            if (k) {
              const src = `${origin}/r2/${encodeURIComponent(k)}`;
              if (!cancelled) setVideoSrc(src);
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

    resolveSource();
    return () => { cancelled = true; };
  }, [uploadKey, uploadId, origin]);

  useEffect(() => {
    // autoplay when source changes
    if (videoSrc && videoRef.current) {
      videoRef.current.pause();
      // try to load and play; some browsers block autoplay with sound
      videoRef.current.load();
      const p = videoRef.current.play();
      if (p && p.catch) p.catch(() => {});
    }
  }, [videoSrc]);

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-black/70 ${className}`}>
      <div className="w-full max-w-4xl mx-4 bg-[#0b0b0b] rounded-lg overflow-hidden shadow-lg">
        <div className="flex items-center justify-between p-3 bg-[#0f1720]">
          <div className="text-white font-semibold">Video Player</div>
          <div className="flex items-center gap-2">
            {videoSrc && (
              <a className="text-sm text-sky-300 hover:underline" href={videoSrc} target="_blank" rel="noreferrer">Open in new tab</a>
            )}
            <button className="text-white bg-red-600 px-3 py-1 rounded" onClick={() => { if (onClose) onClose(); }}>Close</button>
          </div>
        </div>

        <div className="p-4 bg-black">
          {loading && <div className="text-white">Loading video...</div>}
          {error && <div className="text-red-400">{error}</div>}
          {!loading && !error && videoSrc && (
            <video ref={videoRef} controls className="w-full h-[480px] bg-black">
              <source src={videoSrc} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          )}
        </div>
      </div>
    </div>
  );
}
