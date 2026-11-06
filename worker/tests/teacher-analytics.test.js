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

async function getAuthToken(workerUrl, email, password) {
  const res = await fetch(`${workerUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  return data.accessToken;
}

test('teacher analytics returns own course stats only', async () => {
  const workerPort = 8776;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
        VALUES ('analytics-teacher', 'teachern', 'Analytics Teacher', 'analyticsteacher@khub.test', ${escapeSql(hash)}, 'teacher', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO teachers (id, name, email, permitted, deletedAt, createdAt, updatedAt)
        VALUES ('analytics-teacher-profile', 'Analytics Teacher', 'analyticsteacher@khub.test', 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
        VALUES ('analytics-course', 'Analytics Course', 'Test course', 0, 'analyticsteacher@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO lessons (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, deletedAt, createdAt, updatedAt)
        VALUES ('analytics-lesson-1', 'analytics-course', 'Lesson 1', 'Test', 0, NULL, NULL, NULL, 0, 1, NULL, ${escapeSql(now)}, ${escapeSql(now)}),
               ('analytics-lesson-2', 'analytics-course', 'Lesson 2', 'Test', 0, NULL, NULL, NULL, 0, 2, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt)
        VALUES ('analytics-sub-1', 'analytics-course', 'student1@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)}),
               ('analytics-sub-2', 'analytics-course', 'student2@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO NOTHING;

      INSERT INTO lesson_progress (id, userId, courseId, lessonId, completedAt, positionSeconds, durationSeconds, updatedAt)
        VALUES ('lp-1', 'student1@khub.test', 'analytics-course', 'analytics-lesson-1', ${escapeSql(now)}, 0, 0, ${escapeSql(now)}),
               ('lp-2', 'student2@khub.test', 'analytics-course', 'analytics-lesson-1', ${escapeSql(now)}, 0, 0, ${escapeSql(now)}),
               ('lp-3', 'student1@khub.test', 'analytics-course', 'analytics-lesson-2', ${escapeSql(now)}, 0, 0, ${escapeSql(now)})
      ON CONFLICT(userId, lessonId) DO UPDATE SET completedAt = excluded.completedAt;

      INSERT INTO reviews (id, courseId, userId, userEmail, username, rating, comment, deletedAt, createdAt, updatedAt)
        VALUES ('analytics-review-1', 'analytics-course', 'student1@khub.test', 'student1@khub.test', 'Student 1', 5, 'Great!', NULL, ${escapeSql(now)}, ${escapeSql(now)}),
               ('analytics-review-2', 'analytics-course', 'student2@khub.test', 'student2@khub.test', 'Student 2', 4, 'Good', NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;
    `;

    const tempDir = join(tmpdir(), `khub-teacher-analytics-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits; DELETE FROM refresh_sessions;"]);

    workerProc = await startWorker(workerPort);
    const token = await getAuthToken(workerUrl, 'analyticsteacher@khub.test', 'TestPassword123!');
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    // Test 1: Platform analytics
    const res1 = await fetch(`${workerUrl}/api/teacher/analytics`, { headers });
    assert.equal(res1.status, 200, `GET analytics should be 200, got ${res1.status}`);
    const analytics1 = await res1.json();
    assert.equal(analytics1.courses, 1, `Should have 1 course, got ${analytics1.courses}`);
    assert.equal(analytics1.students, 2, `Should have 2 students, got ${analytics1.students}`);
    assert.ok(analytics1.avgRating >= 0, `avgRating should be >= 0`);

    // Test 2: Per-course analytics
    const res2 = await fetch(`${workerUrl}/api/teacher/courses/analytics-course/analytics`, { headers });
    assert.equal(res2.status, 200, `GET course analytics should be 200, got ${res2.status}`);
    const analytics2 = await res2.json();
    assert.equal(analytics2.courseId, 'analytics-course');
    assert.equal(analytics2.totalLessons, 2, `Should have 2 lessons`);
    assert.equal(analytics2.studentCount, 2, `Should have 2 students`);
    assert.ok(analytics2.avgRating >= 0 && analytics2.avgRating <= 5, `avgRating should be 0-5`);

    // Test 3: Unauthenticated → 401
    const res3 = await fetch(`${workerUrl}/api/teacher/analytics`);
    assert.equal(res3.status, 401, `Unauthenticated should be 401, got ${res3.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
