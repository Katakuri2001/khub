import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

function runWrangler(args) {
  return execFileSync('npm', ['exec', '--', 'wrangler', ...args], {
    cwd: '/home/kkn/Downloads/SingaporeProject-main/khub',
    stdio: 'pipe',
    encoding: 'utf8',
  });
}

function escapeSql(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

test('all Phase 1 migrations are recorded as applied in local D1', () => {
  const expected = [
    '0009_lesson_progress_position.sql',
    '0010_lesson_bookmarks.sql',
    '0011_lesson_notes.sql',
    '0012_recently_viewed.sql',
    '0013_wishlists.sql',
    '0014_user_streaks.sql',
    '0015_notification_preferences.sql',
    '0016_course_qa.sql',
  ];
  for (const name of expected) {
    const output = runWrangler([
      'd1', 'execute', 'KHUB_DB',
      '--env', 'local', '--local',
      '--command', `SELECT name FROM d1_migrations WHERE name = ${escapeSql(name)};`,
    ]);
    assert.ok(output.includes(name), `Migration ${name} should be recorded as applied`);
  }
});
