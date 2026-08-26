#!/usr/bin/env node
// Generate an INSERT for the first KHUB admin user and print the wrangler
// command to run it against the remote D1 database.
//
// Usage:
//   node scripts/create_admin.mjs <email> <password>
// The password must be >= 12 chars with upper/lowercase, a digit and a symbol.
import { createRequire } from 'module';

const require = createRequire('/home/kkn/Downloads/SingaporeProject-main/khub/worker/');
const bcrypt = require('bcryptjs');

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: node scripts/create_admin.mjs <email> <password>');
  process.exit(1);
}
if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/.test(password)) {
  console.error('Password must be >= 12 chars with upper/lowercase, a digit and a symbol.');
  process.exit(1);
}

const hash = bcrypt.hashSync(password, 12);
const id = `admin-${Date.now()}`;
const sql = [
  "INSERT INTO users (id, username, name, email, passwordHash, role, status, emailVerifiedAt, createdAt, updatedAt)",
  `VALUES ('${id}', 'admin', 'KHUB Admin', '${email}', '${hash}', 'admin', 'active', NULL, datetime('now'), datetime('now'));`
].join(' ');

console.log('-- SQL to run --');
console.log(sql);
console.log('\n-- Wrangler command --');
console.log(`npx wrangler d1 execute khub --remote --command "${sql.replace(/"/g, '\\"')}"`);