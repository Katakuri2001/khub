import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../..', import.meta.url));
const workerUrl = 'http://127.0.0.1:8799';
let worker;
let workerOutput = '';

async function waitForWorker() {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (worker.exitCode !== null) {
      throw new Error(`Worker exited before becoming ready:\n${workerOutput}`);
    }
    try {
      const response = await fetch(`${workerUrl}/health`);
      if (response.ok) return;
    } catch (error) {
      if (worker.exitCode !== null) throw error;
    }
    await delay(250);
  }
  throw new Error(`Worker did not become ready:\n${workerOutput}`);
}

async function preflight(origin) {
  const headers = origin
    ? {
        Origin: origin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      }
    : {};
  return fetch(`${workerUrl}/auth/login`, { method: 'OPTIONS', headers });
}

before(async () => {
  worker = spawn(
    join(root, 'node_modules/.bin/wrangler'),
    ['dev', '--local', '--port', '8799', '--compatibility-date', '2026-05-03'],
    {
      cwd: root,
      env: { ...process.env, CLOUDFLARE_CF_FETCH_ENABLED: 'false' },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  worker.stdout.on('data', (chunk) => {
    workerOutput += chunk.toString();
  });
  worker.stderr.on('data', (chunk) => {
    workerOutput += chunk.toString();
  });
  await waitForWorker();
});

after(() => {
  if (worker && worker.exitCode === null) worker.kill('SIGTERM');
});

test('allows credentialed preflight from the canonical production origin', async () => {
  const response = await preflight('https://knowledgehubmm.com');
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://knowledgehubmm.com');
  assert.equal(response.headers.get('Access-Control-Allow-Credentials'), 'true');
});

test('continues to allow the active Pages origin', async () => {
  const response = await preflight('https://khub-ef0.pages.dev');
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://khub-ef0.pages.dev');
  assert.equal(response.headers.get('Access-Control-Allow-Credentials'), 'true');
});

test('does not allow a lookalike unlisted origin', async () => {
  const response = await preflight('https://knowledgehubmm.com.attacker.test');
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
});

test('does not allow a preflight without an Origin header', async () => {
  const response = await preflight(null);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
});
