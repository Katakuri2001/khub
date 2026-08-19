import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const requireC = createRequire(import.meta.url);
const serverModule = requireC('../index.js');
const { startServer } = serverModule;

test('signin accepts admin, sub-admin, teacher and user', async () => {
  const serverDir = path.dirname(requireC.resolve('../index.js'));
  const dataDir = path.join(serverDir, 'data');
  const usersFile = path.join(dataDir, 'users.json');
  fs.mkdirSync(dataDir, { recursive: true });

  const users = [
    { username: 'Admin User', email: 'admin@example.com', password: 'adminpass', role: 'admin' },
    { username: 'SubAdmin User', email: 'subadmin@example.com', password: 'subadminpass', role: 'sub-admin' },
    { username: 'Teacher Jane', email: 'teacher@example.com', password: 'teacherpass', role: 'teacher' },
    { username: 'Regular Joe', email: 'user@example.com', password: 'userpass', role: 'user' }
  ];

  fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));

  const server = await startServer(0);
  const port = server.address().port;

  try {
    for (const u of users) {
      const res = await fetch(`http://127.0.0.1:${port}/signin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: u.email, password: u.password })
      });

      assert.equal(res.status, 200, `expected 200 for ${u.role}`);
      const body = await res.json();
      assert.ok(body.token, 'token present');
      assert.equal(body.user.role, u.role);
    }
  } finally {
    server.close();
  }
});
