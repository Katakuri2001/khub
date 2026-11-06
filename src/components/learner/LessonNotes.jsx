import { useState, useEffect } from 'react';

export default function LessonNotes({ lessonId, note, onUpdate }) {
  const [content, setContent] = useState(note || '');
  const [saving, setSaving] = useState(false);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!initialized) {
      setContent(note || '');
      setInitialized(true);
    }
  }, [lessonId, note, initialized]);

  const handleChange = (e) => {
    setContent(e.target.value);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onUpdate(lessonId, content);
    } catch (err) {
      console.error('Failed to save notes', err);
    } finally {
      setSaving(false);
    }
  };

  const handleBlur = () => {
    handleSave();
  };

  return (
    <div className="space-y-3">
      <label className="text-sm font-medium text-slate-300">
        Lesson Notes
      </label>
      <textarea
        value={content}
        onChange={handleChange}
        onBlur={handleBlur}
        rows={4}
        className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-slate-500 focus:border-[#00CBB8] focus:outline-none focus:ring-1 focus:ring-[#00CBB8] transition-all resize-none"
        placeholder="Take private notes for this lesson..."
      />
      {saving && (
        <span className="text-xs text-[#00CBB8]">Saving...</span>
      )}
    </div>
  );
}
