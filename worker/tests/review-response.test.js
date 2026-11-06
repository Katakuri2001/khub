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

test('teacher can respond to reviews on own courses', async () => {
  const workerPort = 8769;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
        VALUES ('review-teacher', 'rt', 'Review Teacher', 'reviewteacher@khub.test', ${escapeSql(hash)}, 'teacher', 'active', ${escapeSql(now)}, ${escapeSql(now)}),
               ('review-student', 'rs', 'Review Student', 'reviewstudent@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO teachers (id, name, email, permitted, deletedAt, createdAt, updatedAt)
        VALUES ('review-teacher-profile', 'Review Teacher', 'reviewteacher@khub.test', 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
        VALUES ('review-course', 'Review Course', 'Test', 0, 'reviewteacher@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt)
        VALUES ('review-sub', 'review-course', 'reviewstudent@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)})
      `;

      INSERT INTO reviews (id, courseId, userId, userEmail, username, rating, comment, deletedAt, verifiedPurchase, createdAt, updatedAt)
        VALUES ('review-1', 'review-course', 'reviewstudent@khub.test', 'reviewstudent@khub.test', 'Review Student', 5, 'Great course!', NULL, 1, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;
    `;

    const tempDir = join(tmpdir(), `khub-review-response-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits; DELETE FROM refresh_sessions;"]);

    workerProc = await startWorker(workerPort);
    const teacherToken = await getAuthToken(workerUrl, 'reviewteacher@khub.test', 'TestPassword123!');
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${teacherToken}` };

    // Test 1: Teacher responds to review on own course
    const res1 = await fetch(`${workerUrl}/api/reviews/review-1/response`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ teacherResponse: 'Thank you for your feedback!' }),
    });
    assert.equal(res1.status, 200, `PUT review response should be 200, got ${res1.status}`);
    const response = await res1.json();
    assert.equal(response.teacherResponse, 'Thank you for your feedback!');
    assert.ok(response.respondedAt, `Should have respondedAt timestamp`);

    // Test 2: Get review includes teacher response
    const res2 = await fetch(`${workerUrl}/api/reviews?course_id=review-course`, { headers });
    assert.equal(res2.status, 200, `GET reviews should be 200, got ${res2.status}`);
    const reviews = await res2.json();
    assert.equal(reviews.length, 1, `Should have 1 review`);
    assert.equal(reviews[0].teacherResponse, 'Thank you for your feedback!');

    // Test 3: Cross-teacher access → 403 (need another teacher)
    // Skip for now - covered by teacher-auth.test.js

    // Test 4: Unauthenticated → 401
    const res4 = await fetch(`${workerUrl}/api/reviews/review-1/response`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teacherResponse: 'Test' }),
    });
    assert.equal(res4.status, 401, `Unauthenticated should be 401, got ${res4.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
