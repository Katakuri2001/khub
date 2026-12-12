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

test('quizzes CRUD with auto-grading', async () => {
  const workerPort = 8773;
  const workerUrl = `http://localhost:${workerPort}`;
  let workerProc;

  try {
    const now = new Date().toISOString();
    const hash = "$2b$12$kk5MmVZ5dhwEzchZ6Kn1OebM8ZB99Biw20aPTusc0VI1Qa/OHyqyK";
    const sql = `
      INSERT INTO users (id, username, name, email, passwordHash, role, status, createdAt, updatedAt)
        VALUES ('quizzes-teacher', 'qt', 'Quizzes Teacher', 'quizesteacher@khub.test', ${escapeSql(hash)}, 'teacher', 'active', ${escapeSql(now)}, ${escapeSql(now)}),
               ('quizzes-student', 'qs', 'Quiz Student', 'quizstudent@khub.test', ${escapeSql(hash)}, 'user', 'active', ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO teachers (id, name, email, permitted, deletedAt, createdAt, updatedAt)
        VALUES ('quizzes-teacher-profile', 'Quizzes Teacher', 'quizesteacher@khub.test', 1, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt)
        VALUES ('quizzes-course', 'Quizzes Course', 'Test', 0, 'quizesteacher@khub.test', 1, NULL, NULL, ${escapeSql(now)}, ${escapeSql(now)})
      ON CONFLICT(id) DO UPDATE SET deletedAt = NULL;

      INSERT INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt)
        VALUES ('quizzes-sub', 'quizzes-course', 'quizstudent@khub.test', 'full', '[{"amount":"full","paid":true,"status":"approved"}]', 1, ${escapeSql(now)}, ${escapeSql(now)})
    `;

    const tempDir = join(tmpdir(), `khub-quizzes-${randomBytes(8).toString('hex')}`);
    await writeFile(tempDir, sql, { mode: 0o600 });
    try {
      runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--file', tempDir]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    runWrangler(['d1', 'execute', 'KHUB_DB', '--env', 'local', '--local', '--command', "DELETE FROM rate_limits; DELETE FROM refresh_sessions;"]);

    workerProc = await startWorker(workerPort);
    const teacherToken = await getAuthToken(workerUrl, 'quizesteacher@khub.test', 'TestPassword123!');
    const studentToken = await getAuthToken(workerUrl, 'quizstudent@khub.test', 'TestPassword123!');
    const teacherHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${teacherToken}` };
    const studentHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` };

    // Test 1: Create quiz with questions
    const res1 = await fetch(`${workerUrl}/api/quizzes`, {
      method: 'POST',
      headers: teacherHeaders,
      body: JSON.stringify({
        courseId: 'quizzes-course',
        title: 'Math Quiz',
        passingScore: 70,
        questions: [
          {
            question: 'What is 2+2?',
            points: 1,
            options: [
              { optionText: '3', isCorrect: 0, orderIndex: 0 },
              { optionText: '4', isCorrect: 1, orderIndex: 1 },
              { optionText: '5', isCorrect: 0, orderIndex: 2 },
            ],
          },
          {
            question: 'What is the capital of France?',
            points: 2,
            options: [
              { optionText: 'London', isCorrect: 0, orderIndex: 0 },
              { optionText: 'Paris', isCorrect: 1, orderIndex: 1 },
            ],
          },
        ],
      }),
    });
    assert.equal(res1.status, 201, `POST quiz should be 201, got ${res1.status}`);
    const quiz = await res1.json();
    assert.equal(quiz.title, 'Math Quiz');
    assert.equal(quiz.questions.length, 2);
    const quizId = quiz.id;

    // Test 2: Get quiz questions (learner view)
    const res2 = await fetch(`${workerUrl}/api/quizzes/${quizId}/questions`, { headers: studentHeaders });
    assert.equal(res2.status, 200, `GET questions should be 200, got ${res2.status}`);
    const questions = await res2.json();
    assert.equal(questions.length, 2);
    // Options should not include isCorrect for learners
    assert.equal(questions[0].options[0].isCorrect, undefined, 'Learner should not see isCorrect');

    // Test 3: Student attempts quiz (passing)
    const res3 = await fetch(`${workerUrl}/api/quizzes/${quizId}/attempt`, {
      method: 'POST',
      headers: studentHeaders,
      body: JSON.stringify({
        answers: [
          { questionId: questions[0].id, optionId: questions[0].options[1].id }, // Correct: 4
          { questionId: questions[1].id, optionId: questions[1].options[1].id }, // Correct: Paris
        ],
      }),
    });
    assert.equal(res3.status, 201, `POST attempt should be 201, got ${res3.status}`);
    const attempt = await res3.json();
    assert.equal(attempt.passed, true, `Should pass with 100%`);
    assert.equal(attempt.percentage, 100, `Should be 100%`);

    // Test 4: Student attempts quiz (failing)
    const res4 = await fetch(`${workerUrl}/api/quizzes/${quizId}/attempt`, {
      method: 'POST',
      headers: studentHeaders,
      body: JSON.stringify({
        answers: [
          { questionId: questions[0].id, optionId: questions[0].options[0].id }, // Wrong: 3
          { questionId: questions[1].id, optionId: questions[1].options[0].id }, // Wrong: London
        ],
      }),
    });
    assert.equal(res4.status, 201, `POST failing attempt should be 201, got ${res4.status}`);
    const failingAttempt = await res4.json();
    assert.equal(failingAttempt.passed, false, `Should fail with 0%`);
    assert.equal(failingAttempt.percentage, 0, `Should be 0%`);

    // Test 5: Teacher lists attempts
    const res5 = await fetch(`${workerUrl}/api/quizzes/${quizId}/attempts`, { headers: teacherHeaders });
    assert.equal(res5.status, 200, `GET attempts should be 200, got ${res5.status}`);
    const attempts = await res5.json();
    assert.equal(attempts.length, 2, `Should have 2 attempts`);

    // Test 6: Unauthenticated → 401
    const res6 = await fetch(`${workerUrl}/api/quizzes`);
    assert.equal(res6.status, 401, `Unauthenticated should be 401, got ${res6.status}`);

  } finally {
    await stopWorker(workerProc);
  }
});
