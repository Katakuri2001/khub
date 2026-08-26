import { useEffect, useState } from 'react';
import { fetchUploads, deleteUpload, clearUploads } from '../../api/uploadsApi';
import { getR2Url } from '../../api/request';

function resolveSrc(upload) {
  const url = upload?.url || '';
  if (!url || url === 'null') return null;
  if (url.startsWith('data:')) return url; // legacy inline data URLs
  if (/^https?:\/\//i.test(url)) return url; // absolute
  // relative "/r2/<key>" -> resolve against the API origin so the
  // image actually hits the Worker/R2 instead of the frontend host
  const key = decodeURIComponent(url.split('/r2/')[1] || upload.filename || '');
  return getR2Url(key);
}

function Thumb({ upload }) {
  const [failed, setFailed] = useState(false);
  const src = resolveSrc(upload);

  if (!src || failed) {
    return (
      <div className="w-28 h-20 rounded-xl bg-white/[0.04] border border-dashed border-white/15 flex flex-col items-center justify-center gap-1 shrink-0">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="w-6 h-6 text-slate-500">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="9" cy="11" r="1.6" />
          <path d="m21 16-4.5-4.5L9 19" />
        </svg>
        <span className="text-[9px] uppercase tracking-wider text-slate-500">no preview</span>
      </div>
    );
  }

  return (
    <div className="w-28 h-20 rounded-xl overflow-hidden border border-white/10 bg-black/30 shrink-0">
      <img
        src={src}
        alt={upload.originalName || upload.filename}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

export default function UploadManager() {
  const [uploads, setUploads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    try {
      const data = await fetchUploads();
      if (Array.isArray(data)) setUploads(data);
      else if (data && Array.isArray(data.results)) setUploads(data.results);
      else setUploads([]);
    } catch {
      setUploads([]);
    }
    setLoading(false);
  }

  async function handleDelete(filename) {
    if (!window.confirm(`Delete "${uploadName(filename)}"? This also removes the file from storage.`)) return;
    setDeleting(filename);
    try {
      await deleteUpload(filename);
      await load();
    } finally {
      setDeleting(null);
    }
  }

  async function handleClear() {
    if (confirm('Clear all stored uploads?')) {
      await clearUploads();
      load();
    }
  }

  function uploadName(u) {
    return typeof u === 'string' ? u : u?.originalName || u?.filename || '';
  }

  return (
    <div className="space-y-3">
      <div className="card-futuristic flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="card-title">Uploaded Files</div>
          <div className="small muted">
            {loading ? 'Loading…' : `${uploads.length} file${uploads.length === 1 ? '' : 's'} stored in R2`}
          </div>
        </div>
        <button
          onClick={handleClear}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 text-sm rounded-full border border-red-500/40 text-red-400 hover:bg-red-500/10 hover:border-red-500/60 transition-colors"
        >
          Clear all
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {[0, 1].map((i) => (
            <div key={i} className="card-futuristic !p-4 flex gap-3 items-center animate-pulse">
              <div className="w-28 h-20 rounded-xl bg-white/[0.07] shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-3/4 rounded bg-white/[0.08]" />
                <div className="h-3 w-1/2 rounded bg-white/[0.06]" />
              </div>
            </div>
          ))}
        </div>
      ) : uploads.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center text-slate-400 font-Poppins text-sm">
          No files uploaded yet. Files added through course lessons appear here.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {uploads.map((upload) => (
            <div
              key={upload.filename}
              className="card-futuristic !p-4 flex gap-3 items-center hover:border-[#00CBB8]/40 transition-colors"
            >
              <Thumb upload={upload} />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-white text-sm truncate" title={upload.originalName || upload.filename}>
                  {upload.originalName || upload.filename}
                </div>
                <div className="small muted truncate font-mono text-[11px] mt-0.5" title={upload.filename}>
                  {upload.filename}
                </div>
                <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                  {upload.contentType && (
                    <span className="px-2 py-0.5 rounded-full bg-[#29B9E7]/12 border border-[#29B9E7]/25 text-[#29B9E7] text-[10px] font-semibold uppercase tracking-wide">
                      {(upload.contentType.split('/')[1] || upload.contentType).slice(0, 10)}
                    </span>
                  )}
                  {Number(upload.size) > 0 && (
                    <span className="text-slate-500 text-[10px]">
                      {(Number(upload.size) / 1024).toFixed(0)} KB
                    </span>
                  )}
                  {upload.createdAt && !isNaN(new Date(upload.createdAt)) && (
                    <span className="text-slate-500 text-[10px]">
                      {new Date(upload.createdAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => handleDelete(upload.filename)}
                disabled={deleting === upload.filename}
                aria-label={`Delete ${upload.originalName || upload.filename}`}
                className="shrink-0 px-3 py-1.5 rounded-full border border-red-500/35 text-red-400 text-xs font-medium hover:bg-red-500/15 hover:border-red-500/60 transition-colors disabled:opacity-50"
              >
                {deleting === upload.filename ? '…' : 'Delete'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
