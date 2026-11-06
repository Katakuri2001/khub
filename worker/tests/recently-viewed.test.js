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
    body: JSON.stringify({ email: 'recenttest@khub.test', password: 'TestPassword123!' }),
  });
  const data = await res.json();
  return data.accessToken;
}

test('recently viewed courses: POST and GET with auth', async () => {
  const workerPort = 8783;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
      VALUES ('recent-test-user', 'recenttest', 'Recent Test', 'recenttest@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
      VALUES ('recent-course-1', 'Recent Course 1', 'First course', 0, 'recenttest@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)}),
             ('recent-course-2', 'Recent Course 2', 'Second course', 0, 'recenttest@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)}),
             ('recent-course-3', 'Recent Course 3', 'Third course', 0, 'recenttest@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;
    `;

    const tempDir = join(tmpdir(), `khub-recent-test-${randomBytes(8).toString('hex')}`);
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

    // Test 1: GET recently viewed (empty initially)
    let res = await fetch(`${workerUrl}/api/recently-viewed`, { headers });
    assert.equal(res.status, 200, `GET recently-viewed should be 200, got ${res.status}`);
    let recent = await res.json();
    assert.equal(recent.length, 0, `Should start with 0 items, got ${recent.length}`);

    // Test 2: POST course 1
    res = await fetch(`${workerUrl}/api/recently-viewed`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId: 'recent-course-1' }),
    });
    assert.equal(res.status, 201, `POST course 1 should be 201, got ${res.status}`);

    // Test 3: POST course 2
    res = await fetch(`${workerUrl}/api/recently-viewed`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId: 'recent-course-2' }),
    });
    assert.equal(res.status, 201, `POST course 2 should be 201, got ${res.status}`);

    // Test 4: GET recently viewed → should have 2, course 2 first (most recent)
    res = await fetch(`${workerUrl}/api/recently-viewed`, { headers });
    assert.equal(res.status, 200, `GET recently-viewed should be 200, got ${res.status}`);
    recent = await res.json();
    assert.equal(recent.length, 2, `Should have 2 items, got ${recent.length}`);
    assert.equal(recent[0].courseId, 'recent-course-2', `Most recent should be course 2, got ${recent[0].courseId}`);

    // Test 5: POST course 1 again → should move to top
    res = await fetch(`${workerUrl}/api/recently-viewed`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId: 'recent-course-1' }),
    });
    assert.equal(res.status, 201, `POST course 1 again should be 201, got ${res.status}`);

    res = await fetch(`${workerUrl}/api/recently-viewed`, { headers });
    recent = await res.json();
    assert.equal(recent.length, 2, `Should still have 2 items (deduped), got ${recent.length}`);
    assert.equal(recent[0].courseId, 'recent-course-1', `Most recent should be course 1, got ${recent[0].courseId}`);

    // Test 6: Invalid courseId → 404
    res = await fetch(`${workerUrl}/api/recently-viewed`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId: 'nonexistent-course' }),
    });
    assert.equal(res.status, 404, `Invalid course should be 404, got ${res.status}`);

    // Test 7: Unauthenticated → 401
    const unauth = await fetch(`${workerUrl}/api/recently-viewed`);
    assert.equal(unauth.status, 401, `Unauthenticated GET should be 401, got ${unauth.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
