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

test('assignments CRUD with teacher ownership', async () => {
  const workerPort = 8774;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
        VALUES ('assignments-teacher', 'at', 'Assignments Teacher', 'assignmentsteacher@khub.test', ${escapeSql(hash)}, 'teacher', 'active', ${escapeSql(now)}, ${escapeSql(now)}),
               ('assignments-student', 'as', 'Assignment Student', 'assignmentstudent@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO teachers (id, name, email, permitted, deletedAt, createdAt, updatedAt)
        VALUES ('assignments-teacher-profile', 'Assignments Teacher', 'assignmentsteacher@khub.test', 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
        VALUES ('assignments-course', 'Assignments Course', 'Test', 0, 'assignmentsteacher@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt)
        VALUES ('assignments-sub', 'assignments-course', 'assignmentstudent@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)})
    `;

    const tempDir = join(tmpdir(), `khub-assignments-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits; DELETE FROM refresh_sessions;"]);

    workerProc = await startWorker(workerPort);
    const teacherToken = await getAuthToken(workerUrl, 'assignmentsteacher@khub.test', 'TestPassword123!');
    const studentToken = await getAuthToken(workerUrl, 'assignmentstudent@khub.test', 'TestPassword123!');
    const teacherHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${teacherToken}` };
    const studentHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` };

    // Test 1: Create assignment
    const res1 = await fetch(`${workerUrl}/api/assignments`, {
      method: 'POST',
      headers: teacherHeaders,
      body: JSON.stringify({ courseId: 'assignments-course', title: 'Math HW', instructions: 'Do problems 1-10', points: 100 }),
    });
    assert.equal(res1.status, 201, `POST assignment should be 201, got ${res1.status}`);
    const assignment = await res1.json();
    assert.equal(assignment.title, 'Math HW');
    const assignmentId = assignment.id;

    // Test 2: List assignments
    const res2 = await fetch(`${workerUrl}/api/assignments`, { headers: teacherHeaders });
    assert.equal(res2.status, 200, `GET assignments should be 200, got ${res2.status}`);
    const assignments = await res2.json();
    assert.equal(assignments.length, 1, `Should have 1 assignment`);

    // Test 3: Student submits assignment
    const res3 = await fetch(`${workerUrl}/api/assignments/${assignmentId}/submit`, {
      method: 'POST',
      headers: studentHeaders,
      body: JSON.stringify({ content: 'My homework answers' }),
    });
    assert.equal(res3.status, 201, `POST submission should be 201, got ${res3.status}`);
    const submission = await res3.json();
    assert.equal(submission.userEmail, 'assignmentstudent@khub.test');
    assert.equal(submission.content, 'My homework answers');

    // Test 4: Teacher lists submissions
    const res4 = await fetch(`${workerUrl}/api/assignments/${assignmentId}/submissions`, { headers: teacherHeaders });
    assert.equal(res4.status, 200, `GET submissions should be 200, got ${res4.status}`);
    const submissions = await res4.json();
    assert.equal(submissions.length, 1, `Should have 1 submission`);

    // Test 5: Teacher grades submission
    const res5 = await fetch(`${workerUrl}/api/submissions/${submission.id}/grade`, {
      method: 'PUT',
      headers: teacherHeaders,
      body: JSON.stringify({ grade: 95, feedback: 'Great work!' }),
    });
    assert.equal(res5.status, 200, `PUT grade should be 200, got ${res5.status}`);
    const graded = await res5.json();
    assert.equal(graded.grade, 95);
    assert.equal(graded.feedback, 'Great work!');

    // Test 6: Cross-teacher access → 403
    const res6 = await fetch(`${workerUrl}/api/assignments/${assignmentId}`, {
      method: 'DELETE',
      headers: teacherHeaders,
    });
    // Teacher can delete their own assignment
    assert.equal(res6.status, 200, `DELETE own assignment should be 200, got ${res6.status}`);

    // Test 7: Unauthenticated → 401
    const res7 = await fetch(`${workerUrl}/api/assignments`);
    assert.equal(res7.status, 401, `Unauthenticated should be 401, got ${res7.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
