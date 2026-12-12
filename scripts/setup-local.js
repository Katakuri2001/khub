import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import {
  applyLocalMigrations,
  assertLocalWranglerConfig,
  markCanonicalBaselineMigrations,
  runLocalD1,
} from './local-d1.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const credentialsPath = path.join(root, '.local-test-credentials.json');
const varsPath = path.join(root, '.dev.vars.local');
const frontendEnvPath = path.join(root, '.env.local');

function randomPassword() {
  return `Khub!${randomBytes(12).toString('base64url')}9A`;
}

function escapeSql(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

async function ensureLocalFrontend() {
  const contents = existsSync(frontendEnvPath) ? await readFile(frontendEnvPath, 'utf8') : '';
  const lines = contents.split(/\r?\n/);
  let found = false;
  const updated = lines.map((line) => {
    if (/^\s*VITE_API_URL\s*=/.test(line)) {
      found = true;
      return 'VITE_API_URL=http://localhost:8787';
    }
    return line;
  });
  if (!found) updated.push('VITE_API_URL=http://localhost:8787');
  await writeFile(frontendEnvPath, updated.join('\n'), { mode: 0o600 });
}

async function ensureLocalVars() {
  if (!existsSync(varsPath)) {
    const values = [
      `JWT_SECRET=${randomBytes(48).toString('base64url')}`,
      `JWT_REFRESH_SECRET=${randomBytes(48).toString('base64url')}`,
      `ADMIN_SETUP_KEY=${randomBytes(32).toString('base64url')}`
    ];
    await writeFile(varsPath, `${values.join('\n')}\n`, { flag: 'wx', mode: 0o600 });
  }

  const contents = await readFile(varsPath, 'utf8');
  for (const key of ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'ADMIN_SETUP_KEY']) {
    if (!new RegExp(`^${key}=.+$`, 'm').test(contents)) {
      throw new Error(`${varsPath} must define ${key}; add a local-only value before setup.`);
    }
  }
}

async function loadCredentials() {
  if (existsSync(credentialsPath)) {
    const credentials = JSON.parse(await readFile(credentialsPath, 'utf8'));
    for (const role of ['admin', 'teacher', 'student']) {
      if (!credentials[role]?.email || !credentials[role]?.password) {
        throw new Error(`${credentialsPath} must contain email and password for ${role}.`);
      }
    }
    return credentials;
  }

  const credentials = Object.fromEntries(
    ['admin', 'teacher', 'student'].map((role) => [
      role,
      { email: `${role}@khub.test`, password: randomPassword() }
    ])
  );
  await writeFile(credentialsPath, `${JSON.stringify(credentials, null, 2)}\n`, {
    flag: 'wx',
    mode: 0o600
  });
  return credentials;
}

async function seedAccounts(credentials) {
  const accounts = [
    ['local-admin-khub', credentials.admin, 'Local Test Admin', 'admin'],
    ['local-teacher-khub', credentials.teacher, 'Local Test Teacher', 'teacher'],
    ['local-student-khub', credentials.student, 'Local Test Student', 'user']
  ];
  const now = new Date().toISOString();
  const rows = [];
  for (const [id, account, username, role] of accounts) {
    const passwordHash = await bcrypt.hash(account.password, 4);
    rows.push(`(${[
      id, username, username, account.email.toLowerCase(), passwordHash, role, 'active', now, now, now
    ].map(escapeSql).join(', ')})`);
  }

  const sql = `INSERT INTO users (id, username, name, email, passwordHash, role, status, emailVerifiedAt, createdAt, updatedAt)
VALUES ${rows.join(',\n')}
ON CONFLICT(id) DO UPDATE SET
  username = excluded.username,
  name = excluded.name,
  email = excluded.email,
  passwordHash = excluded.passwordHash,
  role = excluded.role,
  status = excluded.status,
  emailVerifiedAt = excluded.updatedAt,
  deletedAt = NULL,
  updatedAt = excluded.updatedAt;
`;
  const tempDir = path.join(tmpdir(), `khub-local-seed-${randomBytes(8).toString('hex')}`);
  await mkdir(tempDir);
  const seedPath = path.join(tempDir, 'accounts.sql');
  try {
    await writeFile(seedPath, sql, { mode: 0o600 });
    runLocalD1(seedPath);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

async function main() {
  assertLocalWranglerConfig();
  await ensureLocalFrontend();
  await ensureLocalVars();
  const credentials = await loadCredentials();

  runLocalD1('worker/schema.sql');
  markCanonicalBaselineMigrations();
  applyLocalMigrations();
  runLocalD1('worker/seed.local.sql');
  await seedAccounts(credentials);

  console.log('\nLocal setup complete. The Worker and D1 commands used --local mode.');
  console.log('Frontend API: http://localhost:8787');
  for (const role of ['admin', 'teacher', 'student']) {
    console.log(`${role}: ${credentials[role].email} / ${credentials[role].password}`);
  }
  console.log(`Credentials are saved in ${path.basename(credentialsPath)} (ignored by Git).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error('Local test setup failed:', error.message);
    process.exitCode = 1;
  });
}
