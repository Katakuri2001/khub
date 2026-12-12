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
    body: JSON.stringify({ email: 'notifyprefstest@khub.test', password: 'TestPassword123!' }),
  });
  const data = await res.json();
  return data.accessToken;
}

test('notification preferences: GET/PUT, unread count, mark read', async () => {
  const workerPort = 8780;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
      VALUES ('notify-pref-test-user', 'notifyprefstest', 'Notify Pref Test', 'notifyprefstest@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO notifications (id, type, fromEmail, toEmail, toRole, message, handled, createdAt, updatedAt)
      VALUES ('notify-test-1', 'support', 'notifyprefstest@khub.test', NULL, 'admin', 'Test support notification', 0, ${escapeSql(now)}, ${escapeSql(now)}),
             ('notify-test-2', 'message', 'admin@khub.test', 'notifyprefstest@khub.test', NULL, 'Test direct message', 0, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET
        type = excluded.type,
        fromEmail = excluded.fromEmail,
        toEmail = excluded.toEmail,
        toRole = excluded.toRole,
        message = excluded.message,
        handled = excluded.handled,
        updatedAt = excluded.updatedAt;
    `;

    const tempDir = join(tmpdir(), `khub-notify-pref-test-${randomBytes(8).toString('hex')}`);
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

    // Test 1: GET preferences → defaults
    let res = await fetch(`${workerUrl}/api/notifications/preferences`, { headers });
    assert.equal(res.status, 200, `GET preferences should be 200, got ${res.status}`);
    let prefs = await res.json();
    assert.equal(prefs.emailEnabled, 0, `Default emailEnabled should be 0`);
    assert.equal(prefs.pushEnabled, 1, `Default pushEnabled should be 1`);

    // Test 2: PUT preferences
    res = await fetch(`${workerUrl}/api/notifications/preferences`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ emailEnabled: true, pushEnabled: false, categories: ['payment', 'course'] }),
    });
    assert.equal(res.status, 200, `PUT preferences should be 200, got ${res.status}`);

    // Test 3: GET preferences → should reflect changes
    res = await fetch(`${workerUrl}/api/notifications/preferences`, { headers });
    prefs = await res.json();
    assert.equal(prefs.emailEnabled, 1, `emailEnabled should be 1`);
    assert.equal(prefs.pushEnabled, 0, `pushEnabled should be 0`);
    const categories = JSON.parse(prefs.categories || '[]');
    assert.deepEqual(categories, ['payment', 'course'], `Categories should match`);

    // Test 4: GET unread count → 2 (two notifications, none read)
    res = await fetch(`${workerUrl}/api/notifications/unread-count`, { headers });
    assert.equal(res.status, 200, `GET unread-count should be 200, got ${res.status}`);
    const countData = await res.json();
    assert.equal(countData.unreadCount, 2, `Should have 2 unread notifications, got ${countData.unreadCount}`);

    // Test 5: POST mark read → notify-test-1
    res = await fetch(`${workerUrl}/api/notifications/notify-test-1/read`, {
      method: 'POST',
      headers,
    });
    assert.equal(res.status, 200, `POST mark read should be 200, got ${res.status}`);

    // Test 6: GET unread count → 1 (one read)
    res = await fetch(`${workerUrl}/api/notifications/unread-count`, { headers });
    const countData2 = await res.json();
    assert.equal(countData2.unreadCount, 1, `Should have 1 unread notification after marking one read, got ${countData2.unreadCount}`);

    // Test 7: Unauthenticated → 401
    const unauth = await fetch(`${workerUrl}/api/notifications/preferences`);
    assert.equal(unauth.status, 401, `Unauthenticated GET should be 401, got ${unauth.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
