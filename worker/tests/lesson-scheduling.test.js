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

test('scheduled lesson publishing gates access', async () => {
  const workerPort = 8771;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const futureDate = new Date(Date.now() + 86400000).toISOString(); // Tomorrow
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
        VALUES ('scheduling-teacher', 'st', 'Scheduling Teacher', 'schedulingteacher@khub.test', ${escapeSql(hash)}, 'teacher', 'active', ${escapeSql(now)}, ${escapeSql(now)}),
               ('scheduling-student', 'ss', 'Scheduling Student', 'schedulingstudent@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO teachers (id, name, email, permitted, deletedAt, createdAt, updatedAt)
        VALUES ('scheduling-teacher-profile', 'Scheduling Teacher', 'schedulingteacher@khub.test', 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
        VALUES ('scheduling-course', 'Scheduling Course', 'Test', 0, 'schedulingteacher@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO lessons (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, schedulePublishAt, isPublished, deletedAt, createdAt, updatedAt)
        VALUES ('scheduling-lesson-future', 'scheduling-course', 'Future Lesson', 'Published tomorrow', 0, NULL, NULL, NULL, 0, 1, ${escapeSql(futureDate)}, 1, NULL, ${escapeSql(now)}, ${escapeSql(now)}),
               ('scheduling-lesson-past', 'scheduling-course', 'Past Lesson', 'Published now', 0, NULL, NULL, NULL, 0, 2, NULL, 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt)
        VALUES ('scheduling-sub', 'scheduling-course', 'schedulingstudent@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)})
    `;

    const tempDir = join(tmpdir(), `khub-scheduling-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits; DELETE FROM refresh_sessions;"]);

    workerProc = await startWorker(workerPort);
    const teacherToken = await getAuthToken(workerUrl, 'schedulingteacher@khub.test', 'TestPassword123!');
    const studentToken = await getAuthToken(workerUrl, 'schedulingstudent@khub.test', 'TestPassword123!');
    const teacherHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${teacherToken}` };
    const studentHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` };

    // Test 1: Teacher can see all lessons (including future)
    const res1 = await fetch(`${workerUrl}/api/courses/scheduling-course/lessons`, { headers: teacherHeaders });
    assert.equal(res1.status, 200, `Teacher GET lessons should be 200, got ${res1.status}`);
    const teacherLessons = await res1.json();
    assert.ok(teacherLessons.length >= 2, `Teacher should see all lessons`);

    // Test 2: Student can see past lessons but not future (gated)
    const res2 = await fetch(`${workerUrl}/api/courses/scheduling-course/lessons`, { headers: studentHeaders });
    assert.equal(res2.status, 200, `Student GET lessons should be 200, got ${res2.status}`);
    const studentLessons = await res2.json();
    const futureLesson = studentLessons.find((l) => l.id === 'scheduling-lesson-future');
    const pastLesson = studentLessons.find((l) => l.id === 'scheduling-lesson-past');
    // Future lesson should be locked
    if (futureLesson) {
      assert.equal(futureLesson.locked, true, `Future lesson should be locked for student`);
    }
    // Past lesson should be unlocked
    if (pastLesson) {
      assert.equal(pastLesson.locked, false, `Past lesson should be unlocked for student`);
    }

    // Test 3: Unauthenticated → 401
    const res3 = await fetch(`${workerUrl}/api/courses/scheduling-course/lessons`);
    assert.equal(res3.status, 401, `Unauthenticated should be 401, got ${res3.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
