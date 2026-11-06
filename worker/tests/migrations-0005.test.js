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

test('0005 migration is recorded as applied in local D1', () => {
  const output = runWrangler([
    'd1', 'execute', 'KHUB_DB',
    '--env', 'local', '--local',
    '--command', "SELECT name FROM d1_migrations WHERE name = '0005_auth_hardening.sql';",
  ]);
  assert.ok(output.includes('0005_auth_hardening.sql'), 'Migration 0005 should be recorded as applied');
});
