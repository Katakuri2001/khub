-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT,
  name TEXT,
  email TEXT UNIQUE NOT NULL,
  passwordHash TEXT,
  role TEXT DEFAULT 'user',
  status TEXT DEFAULT 'active',
  created_at INTEGER,
  updated_at INTEGER
);

-- Create refresh tokens table
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER DEFAULT NULL,
  created_at INTEGER NOT NULL
);
