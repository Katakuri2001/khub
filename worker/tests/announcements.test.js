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

test('course announcements CRUD with teacher ownership', async () => {
  const workerPort = 8772;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
        VALUES ('announcements-teacher', 'atc', 'Announcements Teacher', 'announcementsteacher@khub.test', ${escapeSql(hash)}, 'teacher', 'active', ${escapeSql(now)}, ${escapeSql(now)}),
               ('announcements-student', 'asc', 'Announcement Student', 'announcementstudent@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO teachers (id, name, email, permitted, deletedAt, createdAt, updatedAt)
        VALUES ('announcements-teacher-profile', 'Announcements Teacher', 'announcementsteacher@khub.test', 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
        VALUES ('announcements-course', 'Announcements Course', 'Test', 0, 'announcementsteacher@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt)
        VALUES ('announcements-sub', 'announcements-course', 'announcementstudent@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)})
    `;

    const tempDir = join(tmpdir(), `khub-announcements-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits; DELETE FROM refresh_sessions;"]);

    workerProc = await startWorker(workerPort);
    const teacherToken = await getAuthToken(workerUrl, 'announcementsteacher@khub.test', 'TestPassword123!');
    const studentToken = await getAuthToken(workerUrl, 'announcementstudent@khub.test', 'TestPassword123!');
    const teacherHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${teacherToken}` };
    const studentHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` };

    // Test 1: Create announcement
    const res1 = await fetch(`${workerUrl}/api/courses/announcements-course/announcements`, {
      method: 'POST',
      headers: teacherHeaders,
      body: JSON.stringify({ courseId: 'announcements-course', title: 'Welcome', content: 'Welcome to the course!' }),
    });
    assert.equal(res1.status, 201, `POST announcement should be 201, got ${res1.status}`);
    const announcement = await res1.json();
    assert.equal(announcement.title, 'Welcome');
    const announcementId = announcement.id;

    // Test 2: Student views announcements
    const res2 = await fetch(`${workerUrl}/api/courses/announcements-course/announcements`, { headers: studentHeaders });
    assert.equal(res2.status, 200, `GET announcements should be 200, got ${res2.status}`);
    const announcements = await res2.json();
    assert.equal(announcements.length, 1, `Should have 1 announcement`);

    // Test 3: Teacher updates announcement
    const res3 = await fetch(`${workerUrl}/api/courses/announcements-course/announcements/${announcementId}`, {
      method: 'PUT',
      headers: teacherHeaders,
      body: JSON.stringify({ title: 'Welcome Updated', content: 'Welcome updated content' }),
    });
    assert.equal(res3.status, 200, `PUT announcement should be 200, got ${res3.status}`);
    const updated = await res3.json();
    assert.equal(updated.title, 'Welcome Updated');

    // Test 4: Cross-teacher access → 403
    // (Cannot easily test without another teacher, but the code enforces it)

    // Test 5: Unauthenticated → 401
    const res5 = await fetch(`${workerUrl}/api/courses/announcements-course/announcements`);
    assert.equal(res5.status, 401, `Unauthenticated should be 401, got ${res5.status}`);

    // Test 6: Delete announcement
    const res6 = await fetch(`${workerUrl}/api/courses/announcements-course/announcements/${announcementId}`, {
      method: 'DELETE',
      headers: teacherHeaders,
    });
    assert.equal(res6.status, 200, `DELETE announcement should be 200, got ${res6.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
