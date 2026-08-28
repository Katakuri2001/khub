import React, { useEffect, useState } from 'react';
import ImageUploader from '../common/ImageUploader';

export default function CourseForm({ onCreate, editing, onUpdate, onCancel }) {
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState(0);
  const [description, setDescription] = useState('');
  const [parts, setParts] = useState(1);
  const [cover, setCover] = useState('');

  useEffect(() => {
    if (editing) {
      setTitle(editing.title || '');
      setPrice(editing.price || 0);
      setDescription(editing.description || '');
      setParts(editing.parts || 1);
      setCover(editing.cover || '');
    }
  }, [editing]);

  const submit = (ev) => {
    ev.preventDefault();
    const payload = { title, price: Number(price), description, parts: Number(parts) };
    if (cover) payload.cover = cover;
    if (editing) onUpdate(editing.id, payload);
    else onCreate(payload);
    setTitle('');
    setPrice(0);
    setDescription('');
    setParts(1);
    setCover('');
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Course title"
          className="flex-1 px-3 py-2 rounded-lg bg-white/[0.05] border border-white/10 text-white"
          required
        />
        <input
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Price"
          type="number"
          className="w-28 px-3 py-2 rounded-lg bg-white/[0.05] border border-white/10 text-white"
        />
      </div>
      <div>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description"
          className="w-full px-3 py-2 rounded-lg bg-white/[0.05] border border-white/10 text-white"
        />
      </div>
      <div className="flex items-center gap-2">
        <input
          value={parts}
          onChange={(e) => setParts(e.target.value)}
          type="number"
          min={1}
          className="w-20 px-3 py-2 rounded-lg bg-white/[0.05] border border-white/10 text-white"
        />
        <span className="text-sm text-slate-400">Parts</span>
      </div>
      <ImageUploader
        label="Course Cover Image"
        value={cover}
        onChange={setCover}
        onRemove={() => setCover('')}
      />
      <div className="flex gap-2">
        <button
          className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#00CBB8] to-[#29B9E7] text-[#06202b] font-semibold"
          type="submit"
        >
          {editing ? 'Update' : 'Create'}
        </button>
        {editing && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-white/10 text-white"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
