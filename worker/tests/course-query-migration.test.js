import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../..', import.meta.url));

function d1(command) {
  return execFileSync(
    process.execPath,
    [
      join(root, 'node_modules/wrangler/bin/wrangler.js'),
      'd1', 'execute', 'KHUB_DB', '--env', 'local', '--local',
      '--command', command,
    ],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
}

test('local D1 has course metadata columns required by /api/courses', () => {
  const output = d1('PRAGMA table_info(courses);');
  for (const column of ['categoryId', 'instructorId', 'published', 'durationHours', 'level', 'isFeatured']) {
    assert.ok(output.includes(column), `missing courses column: ${column}`);
  }
});
