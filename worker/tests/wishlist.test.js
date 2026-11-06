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
    body: JSON.stringify({ email: 'wishlisttest@khub.test', password: 'TestPassword123!' }),
  });
  const data = await res.json();
  return data.accessToken;
}

test('course wishlists: create, list, delete with auth', async () => {
  const workerPort = 8782;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
      VALUES ('wishlist-test-user', 'wishlisttest', 'Wishlist Test', 'wishlisttest@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
      VALUES ('wish-course-1', 'Wish Course 1', 'First wish course', 0, 'wishlisttest@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)}),
             ('wish-course-2', 'Wish Course 2', 'Second wish course', 0, 'wishlisttest@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;
    `;

    const tempDir = join(tmpdir(), `khub-wishlist-test-${randomBytes(8).toString('hex')}`);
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

    // Test 1: GET wishlist (empty initially)
    let res = await fetch(`${workerUrl}/api/wishlist`, { headers });
    assert.equal(res.status, 200, `GET wishlist should be 200, got ${res.status}`);
    let wishlist = await res.json();
    assert.equal(wishlist.length, 0, `Should start with 0 items, got ${wishlist.length}`);

    // Test 2: POST course 1
    res = await fetch(`${workerUrl}/api/wishlist`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId: 'wish-course-1' }),
    });
    assert.equal(res.status, 201, `POST course 1 should be 201, got ${res.status}`);

    // Test 3: POST course 2
    res = await fetch(`${workerUrl}/api/wishlist`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId: 'wish-course-2' }),
    });
    assert.equal(res.status, 201, `POST course 2 should be 201, got ${res.status}`);

    // Test 4: GET wishlist → should have 2
    res = await fetch(`${workerUrl}/api/wishlist`, { headers });
    assert.equal(res.status, 200, `GET wishlist should be 200, got ${res.status}`);
    wishlist = await res.json();
    assert.equal(wishlist.length, 2, `Should have 2 items, got ${wishlist.length}`);

    // Test 5: POST duplicate → still 2 (UNIQUE constraint)
    res = await fetch(`${workerUrl}/api/wishlist`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId: 'wish-course-1' }),
    });
    assert.equal(res.status, 201, `Duplicate POST should be 201, got ${res.status}`);

    res = await fetch(`${workerUrl}/api/wishlist`, { headers });
    wishlist = await res.json();
    assert.equal(wishlist.length, 2, `Should still have 2 items after duplicate, got ${wishlist.length}`);

    // Test 6: DELETE course 1
    res = await fetch(`${workerUrl}/api/wishlist/wish-course-1`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(res.status, 200, `DELETE course 1 should be 200, got ${res.status}`);

    res = await fetch(`${workerUrl}/api/wishlist`, { headers });
    wishlist = await res.json();
    assert.equal(wishlist.length, 1, `Should have 1 item after delete, got ${wishlist.length}`);

    // Test 7: Invalid courseId → 404
    res = await fetch(`${workerUrl}/api/wishlist`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId: 'nonexistent-course' }),
    });
    assert.equal(res.status, 404, `Invalid course should be 404, got ${res.status}`);

    // Test 8: Unauthenticated → 401
    const unauth = await fetch(`${workerUrl}/api/wishlist`);
    assert.equal(unauth.status, 401, `Unauthenticated GET should be 401, got ${unauth.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
