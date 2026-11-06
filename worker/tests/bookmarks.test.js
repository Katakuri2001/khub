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
    body: JSON.stringify({ email: 'bookmarktest@khub.test', password: 'TestPassword123!' }),
  });
  const data = await res.json();
  return data.accessToken;
}

test('lesson bookmarks: create, list, delete with auth', async () => {
  const workerPort = 8785;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    // Insert test user, course, and lesson into local D1
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
      VALUES ('bookmark-test-user', 'bookmarktest', 'Bookmark Test', 'bookmarktest@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
      VALUES ('bookmark-test-course', 'Bookmark Test Course', 'Test', 0, 'bookmarktest@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO lessons (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, deletedAt, createdAt, updatedAt)
      VALUES ('bookmark-test-lesson', 'bookmark-test-course', 'Bookmark Test Lesson', 'Test', 0, NULL, NULL, NULL, 0, 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;
    `;

    const tempDir = join(tmpdir(), `khub-bookmark-test-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    // Clear rate limits so login works
    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits;"]);

    workerProc = await startWorker(workerPort);
    const token = await getAuthToken(workerUrl);
    assert.ok(token, 'Should obtain auth token');

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    // Test 1: GET bookmarks (empty initially)
    let res = await fetch(`${workerUrl}/api/bookmarks`, { headers });
    assert.equal(res.status, 200, `GET bookmarks should be 200, got ${res.status}`);
    let bookmarks = await res.json();
    assert.equal(bookmarks.length, 0, `Should start with 0 bookmarks, got ${bookmarks.length}`);

    // Test 2: POST bookmark
    res = await fetch(`${workerUrl}/api/bookmarks`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ lessonId: 'bookmark-test-lesson' }),
    });
    assert.equal(res.status, 201, `POST bookmark should be 201, got ${res.status}`);

    // Test 3: GET bookmarks (should have 1 now)
    res = await fetch(`${workerUrl}/api/bookmarks`, { headers });
    assert.equal(res.status, 200, `GET bookmarks should be 200, got ${res.status}`);
    bookmarks = await res.json();
    assert.equal(bookmarks.length, 1, `Should have 1 bookmark, got ${bookmarks.length}`);
    assert.equal(bookmarks[0].lessonId, 'bookmark-test-lesson');

    // Test 4: POST duplicate bookmark (should be ignored due to UNIQUE constraint)
    res = await fetch(`${workerUrl}/api/bookmarks`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ lessonId: 'bookmark-test-lesson' }),
    });
    assert.equal(res.status, 201, `Duplicate bookmark POST should be 201, got ${res.status}`);

    // Test 5: DELETE bookmark
    res = await fetch(`${workerUrl}/api/bookmarks/bookmark-test-lesson`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(res.status, 200, `DELETE bookmark should be 200, got ${res.status}`);

    // Test 6: GET bookmarks (should be empty again)
    res = await fetch(`${workerUrl}/api/bookmarks`, { headers });
    bookmarks = await res.json();
    assert.equal(bookmarks.length, 0, `Should have 0 bookmarks after delete, got ${bookmarks.length}`);

    // Test 7: Unauthenticated access → 401
    const unauth = await fetch(`${workerUrl}/api/bookmarks`);
    assert.equal(unauth.status, 401, `Unauthenticated GET should be 401, got ${unauth.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
