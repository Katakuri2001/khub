import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const root = '/home/kkn/Downloads/SingaporeProject-main/khub';

test('login endpoint returns 429 after exceeding rate limit', async () => {
  const workerPort = 8793;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    workerProc = spawn('npm', ['exec', '--', 'wrangler', 'dev', '--env', 'local', '--local', '--port', String(workerPort)], {
      cwd: root,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    await new Promise((resolve) => setTimeout(resolve, 6000));

    // AUTH_LOGIN_RATE_LIMIT defaults to 10. Make 11 failed login attempts.
    // The 11th should return 429.
    let lastStatus = null;
    for (let i = 0; i < 11; i++) {
      const res = await fetch(`${workerUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nonexistent@khub.test', password: 'wrong-password' }),
      });
      lastStatus = res.status;
    }

    assert.equal(lastStatus, 429, `Expected 429 after rate limit exceeded, got ${lastStatus}`);
  } finally {
    if (workerProc) {
      workerProc.kill('SIGTERM');
    }
  }
});
