import { migrateLocalSchema } from './local-d1.js';

try {
  migrateLocalSchema();
  console.log('Local D1 schema is up to date. All Wrangler commands used --local mode.');
} catch (error) {
  console.error('Local D1 migration failed:', error.message);
  process.exitCode = 1;
}
