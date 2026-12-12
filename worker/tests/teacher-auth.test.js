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

test('teacher cannot access another teacher\'s course data (cross-course = 403)', async () => {
  const workerPort = 8777;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
        VALUES ('teacher-a', 'teachera', 'Teacher A', 'teachera@khub.test', ${escapeSql(hash)}, 'teacher', 'active', ${escapeSql(now)}, ${escapeSql(now)}),
               ('teacher-b', 'teacherb', 'Teacher B', 'teacherb@khub.test', ${escapeSql(hash)}, 'teacher', 'active', ${escapeSql(now)}, ${escapeSql(now)}),
               ('student-a', 'studenta', 'Student A', 'studenta@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO teachers (id, name, email, permitted, deletedAt, createdAt, updatedAt)
        VALUES ('teacher-a-profile', 'Teacher A', 'teachera@khub.test', 1, NULL, ${escapeSql(now)}, ${escapeSql(now)}),
               ('teacher-b-profile', 'Teacher B', 'teacherb@khub.test', 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
        VALUES ('course-a', 'Course A', 'Teacher A course', 0, 'teachera@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)}),
               ('course-b', 'Course B', 'Teacher B course', 0, 'teacherb@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt)
        VALUES ('sub-a', 'course-a', 'studenta@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)}),
               ('sub-b', 'course-b', 'studenta@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)})
    `;

    const tempDir = join(tmpdir(), `khub-teacher-auth-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits; DELETE FROM refresh_sessions;"]);

    workerProc = await startWorker(workerPort);

    const tokenA = await getAuthToken(workerUrl, 'teachera@khub.test', 'TestPassword123!');
    const tokenB = await getAuthToken(workerUrl, 'teacherb@khub.test', 'TestPassword123!');

    const headersA = { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` };
    const headersB = { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` };

    // Teacher A accessing Teacher B's course analytics → 403
    const res = await fetch(`${workerUrl}/api/teacher/courses/course-b/analytics`, { headers: headersA });
    assert.equal(res.status, 403, `Teacher A accessing Course B analytics should be 403, got ${res.status}`);

    // Teacher B accessing Teacher A's course analytics → 403
    const res2 = await fetch(`${workerUrl}/api/teacher/courses/course-a/analytics`, { headers: headersB });
    assert.equal(res2.status, 403, `Teacher B accessing Course A analytics should be 403, got ${res2.status}`);

    // Teacher A accessing own course analytics → 200
    const res3 = await fetch(`${workerUrl}/api/teacher/courses/course-a/analytics`, { headers: headersA });
    assert.equal(res3.status, 200, `Teacher A accessing Course A analytics should be 200, got ${res3.status}`);

    // Teacher A creating assignment for Teacher B's course → 403
    const res4 = await fetch(`${workerUrl}/api/assignments`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ courseId: 'course-b', title: 'HW for Course B' }),
    });
    assert.equal(res4.status, 403, `Teacher A creating assignment for Course B should be 403, got ${res4.status}`);

    // Unauthenticated → 401
    const res5 = await fetch(`${workerUrl}/api/teacher/analytics`);
    assert.equal(res5.status, 401, `Unauthenticated analytics should be 401, got ${res5.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
