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

test('teacher students API returns own course students and progress', async () => {
  const workerPort = 8775;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
        VALUES ('students-teacher', 'teachers', 'Students Teacher', 'studentsteacher@khub.test', ${escapeSql(hash)}, 'teacher', 'active', ${escapeSql(now)}, ${escapeSql(now)}),
               ('students-s1', 's1', 'Student 1', 's1@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)}),
               ('students-s2', 's2', 'Student 2', 's2@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO teachers (id, name, email, permitted, deletedAt, createdAt, updatedAt)
        VALUES ('students-teacher-profile', 'Students Teacher', 'studentsteacher@khub.test', 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
        VALUES ('students-course', 'Students Course', 'Test', 0, 'studentsteacher@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO lessons (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, deletedAt, createdAt, updatedAt)
        VALUES ('students-lesson-1', 'students-course', 'Lesson 1', 'Test', 0, NULL, NULL, NULL, 0, 1, NULL, ${escapeSql(now)}, ${escapeSql(now)}),
               ('students-lesson-2', 'students-course', 'Lesson 2', 'Test', 0, NULL, NULL, NULL, 0, 2, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt)
        VALUES ('students-sub-1', 'students-course', 's1@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)}),
               ('students-sub-2', 'students-course', 's2@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO NOTHING;

      INSERT INTO lesson_progress (id, userId, courseId, lessonId, completedAt, positionSeconds, durationSeconds, updatedAt)
        VALUES ('students-lp-1', 's1@khub.test', 'students-course', 'students-lesson-1', ${escapeSql(now)}, 0, 0, ${escapeSql(now)}),
               ('students-lp-2', 's2@khub.test', 'students-course', 'students-lesson-1', ${escapeSql(now)}, 0, 0, ${escapeSql(now)})
      ON CONFLICT(userId, lessonId) DO UPDATE SET completedAt = excluded.completedAt;
    `;

    const tempDir = join(tmpdir(), `khub-teacher-students-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits; DELETE FROM refresh_sessions;"]);

    workerProc = await startWorker(workerPort);
    const token = await getAuthToken(workerUrl, 'studentsteacher@khub.test', 'TestPassword123!');
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    // Test 1: Get students for own course
    const res1 = await fetch(`${workerUrl}/api/teacher/courses/students-course/students`, { headers });
    assert.equal(res1.status, 200, `GET students should be 200, got ${res1.status}`);
    const students = await res1.json();
    assert.equal(students.length, 2, `Should have 2 students, got ${students.length}`);

    // Test 2: Get student progress
    const res2 = await fetch(`${workerUrl}/api/teacher/courses/students-course/students/s1@khub.test/progress`, { headers });
    assert.equal(res2.status, 200, `GET student progress should be 200, got ${res2.status}`);
    const progress = await res2.json();
    assert.equal(progress.courseId, 'students-course');
    assert.equal(progress.userId, 's1@khub.test');
    assert.equal(progress.completedLessons, 1, `Student 1 should have 1 completed lesson`);
    assert.equal(progress.totalLessons, 2, `Should have 2 total lessons`);

    // Test 3: Cross-course access → 403
    const res3 = await fetch(`${workerUrl}/api/teacher/courses/nonexistent-course/students`, { headers });
    assert.equal(res3.status, 403, `Cross-course access should be 403, got ${res3.status}`);

    // Test 4: Unauthenticated → 401
    const res4 = await fetch(`${workerUrl}/api/teacher/courses/students-course/students`);
    assert.equal(res4.status, 401, `Unauthenticated should be 401, got ${res4.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
