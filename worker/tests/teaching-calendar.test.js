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

test('teaching calendar CRUD with teacher ownership', async () => {
  const workerPort = 8770;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
        VALUES ('calendar-teacher', 'ct', 'Calendar Teacher', 'calendarteacher@khub.test', ${escapeSql(hash)}, 'teacher', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO teachers (id, name, email, permitted, deletedAt, createdAt, updatedAt)
        VALUES ('calendar-teacher-profile', 'Calendar Teacher', 'calendarteacher@khub.test', 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;
    `;

    const tempDir = join(tmpdir(), `khub-calendar-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits; DELETE FROM refresh_sessions;"]);

    workerProc = await startWorker(workerPort);
    const token = await getAuthToken(workerUrl, 'calendarteacher@khub.test', 'TestPassword123!');
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    // Test 1: Create calendar event
    const res1 = await fetch(`${workerUrl}/api/teacher/calendar`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ title: 'Office Hours', startsAt: tomorrow, endsAt: tomorrow, type: 'office_hours' }),
    });
    assert.equal(res1.status, 201, `POST calendar event should be 201, got ${res1.status}`);
    const event = await res1.json();
    assert.equal(event.title, 'Office Hours');
    const eventId = event.id;

    // Test 2: List calendar events
    const res2 = await fetch(`${workerUrl}/api/teacher/calendar`, { headers });
    assert.equal(res2.status, 200, `GET calendar should be 200, got ${res2.status}`);
    const events = await res2.json();
    assert.equal(events.length, 1, `Should have 1 event`);

    // Test 3: Update calendar event
    const res3 = await fetch(`${workerUrl}/api/teacher/calendar/${eventId}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ title: 'Updated Office Hours' }),
    });
    assert.equal(res3.status, 200, `PUT calendar event should be 200, got ${res3.status}`);
    const updated = await res3.json();
    assert.equal(updated.title, 'Updated Office Hours');

    // Test 4: Delete calendar event
    const res4 = await fetch(`${workerUrl}/api/teacher/calendar/${eventId}`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(res4.status, 200, `DELETE calendar event should be 200, got ${res4.status}`);

    // Test 5: Unauthenticated → 401
    const res5 = await fetch(`${workerUrl}/api/teacher/calendar`);
    assert.equal(res5.status, 401, `Unauthenticated should be 401, got ${res5.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
