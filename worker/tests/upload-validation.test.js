import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const root = '/home/kkn/Downloads/SingaporeProject-main/khub';

test('upload endpoints require authentication before file validation', async () => {
  const workerPort = 8787;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    workerProc = spawn('npm', ['exec', '--', 'wrangler', 'dev', '--env', 'local', '--local', '--port', String(workerPort)], {
      cwd: root,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    await new Promise((resolve) => setTimeout(resolve, 6000));

    // Unauthenticated PDF upload → 401 (auth checked before validation)
    const res = await fetch(`${workerUrl}/api/uploads/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf' },
      body: new ArrayBuffer(100),
    });
    assert.equal(res.status, 401, `Expected 401 for unauthenticated upload, got ${res.status}`);

    // Unauthenticated raw upload → 401
    const res2 = await fetch(`${workerUrl}/api/uploads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf' },
      body: new ArrayBuffer(100),
    });
    assert.equal(res2.status, 401, `Expected 401 for unauthenticated raw upload, got ${res2.status}`);
  } finally {
    if (workerProc) {
      workerProc.kill('SIGTERM');
    }
  }
});
