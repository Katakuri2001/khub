import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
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

test('unauthenticated request to existing R2 lesson media returns 401', async () => {
  const workerPort = 8794;
  const workerUrl = `http://localhost:${workerPort}`;
  const uploadKey = 'r2-auth-lesson-media-key';
  let workerProc;

  try {
    const now = new Date().toISOString();
    const courseId = 'r2-auth-course';
    const lessonId = 'r2-auth-lesson';

    // Insert course, lesson, and upload record into local D1
    const sql = `
      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
      VALUES (${escapeSql(courseId)}, 'R2 Auth Test Course', 'Test', 0, 'r2auth@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO lessons (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, deletedAt, createdAt, updatedAt)
      VALUES (${escapeSql(lessonId)}, ${escapeSql(courseId)}, 'R2 Auth Test Lesson', 'Test', 0, '/r2/${uploadKey}', ${escapeSql(uploadKey)}, '/r2/${uploadKey}', 0, 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO uploads (id, filename, originalName, url, contentType, createdAt)
      VALUES ('r2-auth-upload-id', ${escapeSql(uploadKey)}, 'test.mp4', '/r2/${uploadKey}', 'video/mp4', ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET
        filename = excluded.filename,
        originalName = excluded.originalName,
        url = excluded.url,
        contentType = excluded.contentType,
        createdAt = excluded.createdAt;
    `;

    const tempDir = join(tmpdir(), `khub-r2-auth-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    // Upload a test file to the local R2 bucket so the object exists
    const r2TestFile = join(tmpdir(), 'r2-test-file.bin');
    await writeFile(r2TestFile, 'test video content');
    runWrangler([
      'r2', 'object', 'put', `khub-local-uploads/${uploadKey}`,
      '--file', r2TestFile,
      '--env', 'local', '--local',
    ]);

    // Start the local Worker
    workerProc = spawn('npm', ['exec', '--', 'wrangler', 'dev', '--env', 'local', '--local', '--port', String(workerPort)], {
      cwd: root,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    await new Promise((resolve) => setTimeout(resolve, 6000));

    // Unauthenticated request to existing lesson media → should be 401
    const res = await fetch(`${workerUrl}/r2/${uploadKey}`);
    assert.equal(res.status, 401, `Unauthenticated R2 access should be 401, got ${res.status}`);
  } finally {
    try {
      await rm(join(tmpdir(), 'r2-test-file.bin'), { force: true });
    } catch {
      /* ignore */
    }
    if (workerProc) {
      workerProc.kill('SIGTERM');
    }
  }
});
