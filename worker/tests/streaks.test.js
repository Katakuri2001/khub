import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const root = '/home/kkn/Downloads/SingaporeProject-main/khub';

function runWrangler(args) {
  return execFileSync('npm', ['exec', '--', 'wrangler', ...args], {
    cwd: root,
    stdio: 'pipe',
    encoding: 'utf8',
  });
}

function escapeSql(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

async function startWorker(port) {
  const proc = spawn('npm', ['exec', '--', 'wrangler', 'dev', '--env', 'local', '--local', '--port', String(port)], {
    cwd: root,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  await new Promise((resolve) => setTimeout(resolve, 6000));
  return proc;
}

async function stopWorker(proc) {
  if (proc) proc.kill('SIGTERM');
}

async function getAuthToken(workerUrl) {
  const res = await fetch(`${workerUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'streaktest@khub.test', password: 'TestPassword123!' }),
  });
  const data = await res.json();
  return data.accessToken;
}

test('learning streaks: GET streaks and update on lesson completion', async () => {
  const workerPort = 8781;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
      VALUES ('streak-test-user', 'streaktest', 'Streak Test', 'streaktest@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
      VALUES ('streak-test-course', 'Streak Test Course', 'Test', 0, 'streaktest@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO lessons (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, deletedAt, createdAt, updatedAt)
      VALUES ('streak-test-lesson-1', 'streak-test-course', 'Streak Lesson 1', 'Test', 0, NULL, NULL, NULL, 0, 1, NULL, ${escapeSql(now)}, ${escapeSql(now)}),
             ('streak-test-lesson-2', 'streak-test-course', 'Streak Lesson 2', 'Test', 0, NULL, NULL, NULL, 0, 2, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;
    `;

    const tempDir = join(tmpdir(), `khub-streak-test-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits;"]);

    workerProc = await startWorker(workerPort);
    const token = await getAuthToken(workerUrl);
    assert.ok(token, 'Should obtain auth token');

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    // Test 1: GET streaks with no activity → zeros
    let res = await fetch(`${workerUrl}/api/streaks`, { headers });
    assert.equal(res.status, 200, `GET streaks should be 200, got ${res.status}`);
    let streaks = await res.json();
    assert.equal(streaks.currentStreak, 0, `Should start with 0 streak, got ${streaks.currentStreak}`);
    assert.equal(streaks.longestStreak, 0, `Should start with 0 longest streak, got ${streaks.longestStreak}`);

    // Test 2: POST lesson completion → streak becomes 1
    res = await fetch(`${workerUrl}/api/progress`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ lessonId: 'streak-test-lesson-1', positionSeconds: 120, durationSeconds: 300 }),
    });
    assert.equal(res.status, 201, `POST progress should be 201, got ${res.status}`);

    // Test 3: GET streaks → currentStreak should be 1
    res = await fetch(`${workerUrl}/api/streaks`, { headers });
    streaks = await res.json();
    assert.equal(streaks.currentStreak, 1, `Streak should be 1 after first lesson, got ${streaks.currentStreak}`);
    assert.equal(streaks.longestStreak, 1, `Longest streak should be 1, got ${streaks.longestStreak}`);

    // Test 4: POST another lesson → streak should still be 1 (same day)
    res = await fetch(`${workerUrl}/api/progress`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ lessonId: 'streak-test-lesson-2', positionSeconds: 60, durationSeconds: 300 }),
    });
    assert.equal(res.status, 201, `POST second progress should be 201, got ${res.status}`);

    res = await fetch(`${workerUrl}/api/streaks`, { headers });
    streaks = await res.json();
    assert.equal(streaks.currentStreak, 1, `Streak should still be 1 (same day), got ${streaks.currentStreak}`);

    // Test 5: Unauthenticated → 401
    const unauth = await fetch(`${workerUrl}/api/streaks`);
    assert.equal(unauth.status, 401, `Unauthenticated GET should be 401, got ${unauth.status}`);

    // Test 6: POST progress with position data → stored correctly
    res = await fetch(`${workerUrl}/api/progress`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ lessonId: 'streak-test-lesson-1', positionSeconds: 45, durationSeconds: 300 }),
    });
    assert.equal(res.status, 201, `POST progress with position should be 201, got ${res.status}`);
    const entry = await res.json();
    assert.equal(entry.positionSeconds, 45, `Position should be 45, got ${entry.positionSeconds}`);
    assert.equal(entry.durationSeconds, 300, `Duration should be 300, got ${entry.durationSeconds}`);

  } finally {
    await stopWorker(workerProc);
  }
});
