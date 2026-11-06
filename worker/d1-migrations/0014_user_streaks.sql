CREATE TABLE IF NOT EXISTS user_streaks (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL UNIQUE,
  currentStreak INTEGER NOT NULL DEFAULT 0,
  longestStreak INTEGER NOT NULL DEFAULT 0,
  lastActivityDate TEXT,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_streaks_user ON user_streaks(userId);
