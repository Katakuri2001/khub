INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
SELECT
  CAST(legacy_courses.id AS TEXT),
  legacy_courses.title,
  legacy_courses.description,
  COALESCE(legacy_courses.price, 0),
  COALESCE(legacy_users.email, legacy_courses.instructor_id),
  COALESCE(legacy_courses.parts, 1),
  COALESCE(NULLIF(legacy_courses.cover, ''), legacy_courses.thumbnail),
  NULL,
  COALESCE(legacy_courses.created_at, CURRENT_TIMESTAMP),
  COALESCE(legacy_courses.updated_at, legacy_courses.created_at, CURRENT_TIMESTAMP)
FROM legacy_courses
LEFT JOIN legacy_users ON legacy_users.id = legacy_courses.author_id
WHERE NOT EXISTS (
  SELECT 1 FROM courses WHERE courses.id = CAST(legacy_courses.id AS TEXT)
);
