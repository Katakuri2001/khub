import { useEffect, useState } from 'react';
import { fetchUploads, deleteUpload, clearUploads } from '../../api/uploadsApi';

export default function UploadManager() {
  const [uploads, setUploads] = useState([]);
  const [loading, setLoading] = useState(true);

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
    await deleteUpload(filename);
    load();
  }

  async function handleClear() {
    if (confirm('Clear all stored uploads?')) {
      await clearUploads();
      load();
    }
  }

  return (
    <div className="space-y-3">
      <div className="card-futuristic">
        <div className="card-title">Upload Manager</div>
        <div className="small muted">
          Stored uploads (data URLs and server uploads cached locally)
        </div>
        <div className="mt-2">
          <button onClick={handleClear} className="btn-neon px-3 py-1">
            Clear all
          </button>
        </div>
      </div>
      {loading ? (
        <div className="muted">Loading...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {uploads.length === 0 && <div className="muted">No uploads</div>}
          {uploads.map((upload) => (
            <div
              key={upload.filename}
              className="card-futuristic flex gap-3 items-center"
            >
              <div className="w-28 h-20 rounded-image overflow-hidden">
                {upload.url && (
                  <img
                    src={upload.url}
                    alt={upload.originalName || upload.filename}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="flex-1">
                <div className="font-medium text-[#2F327D]">
                  {upload.originalName || upload.filename}
                </div>
                <div className="small muted">
                  {new Date(upload.createdAt).toLocaleString()}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => handleDelete(upload.filename)}
                  className="px-2 py-1 bg-red-600 rounded text-[#2F327D] text-sm"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}