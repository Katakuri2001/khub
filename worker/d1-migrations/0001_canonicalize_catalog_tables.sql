ALTER TABLE categories RENAME TO categories_legacy_snapshot_0001;
CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT,
  createdAt TEXT NOT NULL
);
INSERT INTO categories (id, name, icon, createdAt)
SELECT CAST(id AS TEXT), name, icon, COALESCE(created_at, CURRENT_TIMESTAMP)
FROM categories_legacy_snapshot_0001;

ALTER TABLE bundles RENAME TO bundles_legacy_snapshot_0001;
CREATE TABLE bundles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  courseIds TEXT,
  discountPercent INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
INSERT INTO bundles (id, title, courseIds, discountPercent, createdAt, updatedAt)
SELECT
  CAST(id AS TEXT),
  title,
  course_ids,
  COALESCE(discount_percent, 0),
  COALESCE(created_at, CURRENT_TIMESTAMP),
  COALESCE(created_at, CURRENT_TIMESTAMP)
FROM bundles_legacy_snapshot_0001;

ALTER TABLE news RENAME TO news_legacy_snapshot_0001;
CREATE TABLE news (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT,
  authorName TEXT,
  visible INTEGER NOT NULL DEFAULT 1,
  deletedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
INSERT INTO news (id, title, body, authorName, visible, deletedAt, createdAt, updatedAt)
SELECT
  CAST(id AS TEXT),
  title,
  body,
  author_name,
  COALESCE(visible, 1),
  deletedAt,
  COALESCE(created_at, CURRENT_TIMESTAMP),
  COALESCE(created_at, CURRENT_TIMESTAMP)
FROM news_legacy_snapshot_0001;
