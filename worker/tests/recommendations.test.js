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
    body: JSON.stringify({ email: 'recommendtest@khub.test', password: 'TestPassword123!' }),
  });
  const data = await res.json();
  return data.accessToken;
}

test('personalized recommendations: GET returns category-based recommendations', async () => {
  const workerPort = 8778;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const categoryId = 'rec-test-category';
    const sql = `
      INSERT INTO categories (id, name, icon, createdAt)
      VALUES ('${categoryId}', 'Test Category', 'FaTest', ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET name = excluded.name;

      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
      VALUES ('rec-test-user', 'recommendtest', 'Recommend Test', 'recommendtest@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt, categoryId)
      VALUES
        ('rec-course-1', 'Recommended Course 1', 'A recommended course', 0, 'recommendtest@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)}, '${categoryId}'),
        ('rec-course-2', 'Recommended Course 2', 'Another recommended course', 0, 'recommendtest@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)}, '${categoryId}')
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO lessons (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, deletedAt, createdAt, updatedAt)
      VALUES ('rec-lesson-1', 'rec-course-1', 'Rec Lesson 1', 'Test', 0, NULL, NULL, NULL, 0, 1, NULL, ${escapeSql(now)}, ${escapeSql(now)}),
             ('rec-lesson-2', 'rec-course-2', 'Rec Lesson 2', 'Test', 0, NULL, NULL, NULL, 0, 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt)
      VALUES ('rec-test-sub', 'rec-course-2', 'recommendtest@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET
        courseId = excluded.courseId,
        userEmail = excluded.userEmail,
        paymentPlan = excluded.paymentPlan,
        payments = excluded.payments,
        active = excluded.active,
        updatedAt = excluded.updatedAt;

      DELETE FROM lesson_progress WHERE userId = 'rec-test-user' AND courseId = 'rec-course-1';
      INSERT INTO lesson_progress (id, userId, courseId, lessonId, completedAt, positionSeconds, durationSeconds, updatedAt)
      VALUES ('rec-progress-1', 'rec-test-user', 'rec-course-1', 'rec-lesson-1', ${escapeSql(now)}, 0, 0, ${escapeSql(now)})
      ON CONFLICT(userId, lessonId) DO UPDATE SET completedAt = excluded.completedAt;
    `;

    const tempDir = join(tmpdir(), `khub-rec-test-${randomBytes(8).toString('hex')}`);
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

    // Test 1: GET recommendations
    const res = await fetch(`${workerUrl}/api/recommendations`, { headers });
    assert.equal(res.status, 200, `GET recommendations should be 200, got ${res.status}`);
    const recommendations = await res.json();
    assert.ok(Array.isArray(recommendations), `Should return an array`);

    // Should recommend rec-course-1 (same category as completed lesson, not enrolled)
    const courseIds = recommendations.map((r) => r.id);
    assert.ok(courseIds.includes('rec-course-1'), `Should recommend rec-course-1 (completed but not enrolled)`);

    // Should NOT recommend rec-course-2 (already enrolled)
    assert.ok(!courseIds.includes('rec-course-2'), `Should not recommend rec-course-2 (already enrolled)`);

    // Test 2: Unauthenticated → 401
    const unauth = await fetch(`${workerUrl}/api/recommendations`);
    assert.equal(unauth.status, 401, `Unauthenticated GET should be 401, got ${unauth.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
