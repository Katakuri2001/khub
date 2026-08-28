import { useRef, useState, useEffect } from 'react';
import { uploadFile, resolveMediaUrl } from '../../api/request';
import { IconUpload, IconTrash } from '../../components/Icons';

export default function ImageUploader({
  value = null,
  onChange,
  onRemove,
  label = 'Image',
  accept = 'image/*',
  resetAfterUpload = false,
  className = '',
}) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(
    () => () => {
      if (preview && preview.startsWith('blob:')) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const display = preview || (value ? resolveMediaUrl(value) : null);

  const handleSelect = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    setError('');
    setFile(f);
    if (preview && preview.startsWith('blob:')) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(f));
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const res = await uploadFile(file);
      const rec = Array.isArray(res) ? res[0] : res;
      const ref =
        rec && (rec.url || rec.filename || rec.key)
          ? rec.url || rec.filename || rec.key
          : null;
      if (!ref) throw new Error('Upload failed: no URL returned');
      if (onChange) onChange(ref);
      if (resetAfterUpload) {
        if (preview && preview.startsWith('blob:')) URL.revokeObjectURL(preview);
        setFile(null);
        setPreview(null);
      }
    } catch (err) {
      setError(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = () => {
    if (preview && preview.startsWith('blob:')) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setError('');
    if (onRemove) onRemove();
  };

  const openPicker = () => {
    if (!uploading && inputRef.current) inputRef.current.click();
  };

  return (
    <div className={`space-y-3 ${className}`}>
      {label && <div className="text-sm font-medium text-slate-300">{label}</div>}
      <div
        onClick={openPicker}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openPicker()}
        className={`group relative flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-6 transition-colors hover:border-[#00CBB8]/50 hover:bg-white/[0.05] ${
          display ? 'border-solid border-white/10' : ''
        }`}
      >
        {display ? (
          <img src={display} alt={label} className="max-h-44 w-auto rounded-lg object-cover" />
        ) : (
          <>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.06] text-slate-300 transition-colors group-hover:text-[#00CBB8]">
              <IconUpload className="h-5 w-5" />
            </div>
            <div className="text-center">
              <div className="text-sm text-slate-300">Click to upload an image</div>
              <div className="text-xs text-slate-500">PNG, JPG or GIF</div>
            </div>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleSelect}
          className="hidden"
        />
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/50 backdrop-blur-sm">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-[#00CBB8]" />
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {file && !uploading && (
          <button
            type="button"
            onClick={handleUpload}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#00CBB8] to-[#29B9E7] px-4 py-2 text-sm font-semibold text-[#06202b] transition hover:shadow-lg hover:shadow-[#00CBB8]/20"
          >
            <IconUpload className="h-4 w-4" /> Upload
          </button>
        )}
        {display && (
          <button
            type="button"
            onClick={openPicker}
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-sm text-slate-200 transition hover:border-[#00CBB8]/50 hover:text-[#00CBB8] disabled:opacity-50"
          >
            Replace
          </button>
        )}
        {display && (
          <button
            type="button"
            onClick={handleRemove}
            className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-4 py-2 text-sm text-red-400 transition hover:bg-red-500/10"
          >
            <IconTrash className="h-4 w-4" /> Remove
          </button>
        )}
      </div>
    </div>
  );
}
