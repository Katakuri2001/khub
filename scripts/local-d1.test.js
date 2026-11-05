import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLocalMigrationBaselineSql } from './local-d1.js';

test('local canonical schema records historical migrations before applying new ones', () => {
  const sql = getLocalMigrationBaselineSql();

  assert.match(sql, /CREATE TABLE IF NOT EXISTS d1_migrations/);
  assert.match(sql, /INSERT OR IGNORE INTO d1_migrations \(name, applied_at\)/);
  assert.match(sql, /0001_canonicalize_catalog_tables\.sql/);
  assert.match(sql, /0002_import_legacy_courses\.sql/);
});

test('importing local database setup does not run it', () => {
  const setupPath = fileURLToPath(new URL('./setup-local.js', import.meta.url));
  const result = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', `import(${JSON.stringify(setupPath)})`],
    { cwd: path.dirname(setupPath), encoding: 'utf8' },
  );

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, '');
});
