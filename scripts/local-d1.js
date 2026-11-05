import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const historicalMigrations = [
  '0001_canonicalize_catalog_tables.sql',
  '0002_import_legacy_courses.sql',
];

export function getLocalMigrationBaselineSql() {
  const rows = historicalMigrations
    .map((name) => `('${name}', CURRENT_TIMESTAMP)`)
    .join(', ');
  return `CREATE TABLE IF NOT EXISTS d1_migrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT OR IGNORE INTO d1_migrations (name, applied_at) VALUES ${rows};`;
}

export function assertLocalWranglerConfig() {
  const config = readFileSync(path.join(root, 'wrangler.toml'), 'utf8');
  const localStart = config.indexOf('[env.local]');
  const localConfig = localStart < 0 ? '' : config.slice(localStart);
  if (
    !localConfig.includes('database_id = "f31f29c9-8c8a-4bd0-9e97-7a8a2c533f81"') ||
    localConfig.includes('database_id = "31607932-ab93-4309-a539-ac297a6ea620"') ||
    !localConfig.includes('migrations_dir = "worker/d1-migrations"')
  ) {
    throw new Error('Local Wrangler D1 configuration is missing, points at production, or has no migration directory.');
  }
}

function runWrangler(args) {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  execFileSync(npm, ['exec', '--', 'wrangler', ...args], { cwd: root, stdio: 'inherit' });
}

export function runLocalD1(file) {
  runWrangler([
    'd1', 'execute', 'KHUB_DB',
    '--env', 'local', '--local', '--file', file,
  ]);
}

export function markCanonicalBaselineMigrations() {
  runWrangler([
    'd1', 'execute', 'KHUB_DB',
    '--env', 'local', '--local', '--command', getLocalMigrationBaselineSql(),
  ]);
}

export function applyLocalMigrations() {
  runWrangler([
    'd1', 'migrations', 'apply', 'KHUB_DB',
    '--env', 'local', '--local',
  ]);
}

export function migrateLocalSchema() {
  assertLocalWranglerConfig();
  runLocalD1('worker/schema.sql');
  markCanonicalBaselineMigrations();
  applyLocalMigrations();
}
