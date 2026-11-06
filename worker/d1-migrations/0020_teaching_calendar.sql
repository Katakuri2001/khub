CREATE TABLE IF NOT EXISTS teaching_events (
  id TEXT PRIMARY KEY,
  teacherId TEXT NOT NULL,
  title TEXT NOT NULL,
  startsAt TEXT NOT NULL,
  endsAt TEXT NOT NULL,
  type TEXT,
  updatedAt TEXT NOT NULL,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_teacher ON teaching_events(teacherId, startsAt);
