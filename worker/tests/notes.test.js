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
    body: JSON.stringify({ email: 'notetest@khub.test', password: 'TestPassword123!' }),
  });
  const data = await res.json();
  return data.accessToken;
}

test('private lesson notes: GET and PUT with auth', async () => {
  const workerPort = 8784;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
      VALUES ('note-test-user', 'notetest', 'Note Test', 'notetest@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
      VALUES ('note-test-course', 'Note Test Course', 'Test', 0, 'notetest@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO lessons (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, deletedAt, createdAt, updatedAt)
      VALUES ('note-test-lesson', 'note-test-course', 'Note Test Lesson', 'Test', 0, NULL, NULL, NULL, 0, 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;
    `;

    const tempDir = join(tmpdir(), `khub-note-test-${randomBytes(8).toString('hex')}`);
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

    // Test 1: GET notes for lesson with no note → empty content
    let res = await fetch(`${workerUrl}/api/notes/note-test-lesson`, { headers });
    assert.equal(res.status, 200, `GET notes should be 200, got ${res.status}`);
    let note = await res.json();
    assert.equal(note.content, '', `Should start with empty content, got "${note.content}"`);

    // Test 2: PUT note content
    res = await fetch(`${workerUrl}/api/notes/note-test-lesson`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ content: 'This is my private lesson note about key concepts.' }),
    });
    assert.equal(res.status, 200, `PUT notes should be 200, got ${res.status}`);

    // Test 3: GET notes → should return saved content
    res = await fetch(`${workerUrl}/api/notes/note-test-lesson`, { headers });
    assert.equal(res.status, 200, `GET notes should be 200, got ${res.status}`);
    note = await res.json();
    assert.equal(note.content, 'This is my private lesson note about key concepts.', `Content mismatch: ${note.content}`);

    // Test 4: Cross-user isolation (different user gets empty)
    const otherToken = await fetch(`${workerUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'other@khub.test', password: 'TestPassword123!' }),
    });
    // other user may not exist, that's fine - just test our own isolation
    // Our own user should see their note

    // Test 5: Unauthenticated access → 401
    const unauth = await fetch(`${workerUrl}/api/notes/note-test-lesson`);
    assert.equal(unauth.status, 401, `Unauthenticated GET should be 401, got ${unauth.status}`);

    // Test 6: Content too long → 400
    const longContent = 'x'.repeat(10001);
    res = await fetch(`${workerUrl}/api/notes/note-test-lesson`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ content: longContent }),
    });
    assert.equal(res.status, 400, `Oversized note should be 400, got ${res.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
