CREATE TABLE IF NOT EXISTS notification_preferences (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL UNIQUE,
  emailEnabled INTEGER NOT NULL DEFAULT 0,
  pushEnabled INTEGER NOT NULL DEFAULT 1,
  categories TEXT,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_prefs_user ON notification_preferences(userId);

CREATE TABLE IF NOT EXISTS user_notification_read (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  notificationId TEXT NOT NULL,
  readAt TEXT NOT NULL,
  UNIQUE(userId, notificationId)
);
CREATE INDEX IF NOT EXISTS idx_read_user ON user_notification_read(userId);
