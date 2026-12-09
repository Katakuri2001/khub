import assert from 'node:assert/strict';
import test from 'node:test';
import { restoreSession } from './authBootstrap.js';

test('restoreSession validates an existing token without refreshing', async () => {
  const session = { valid: true, user: { role: 'admin' } };
  let refreshCalls = 0;
  const validatedTokens = [];

  const result = await restoreSession(
    'existing-token',
    async () => {
      refreshCalls += 1;
      return 'refreshed-token';
    },
    async (token) => {
      validatedTokens.push(token);
      return session;
    }
  );

  assert.equal(refreshCalls, 0);
  assert.deepEqual(validatedTokens, ['existing-token']);
  assert.equal(result, session);
});

test('restoreSession refreshes before validating when the token is missing', async () => {
  const operations = [];
  const session = { valid: true, user: { role: 'teacher' } };

  const result = await restoreSession(
    null,
    async () => {
      operations.push('refresh');
      return 'refreshed-token';
    },
    async (token) => {
      operations.push(`validate:${token}`);
      return session;
    }
  );

  assert.deepEqual(operations, ['refresh', 'validate:refreshed-token']);
  assert.equal(result, session);
});

test('restoreSession returns null when refresh has no token', async () => {
  let validationCalls = 0;

  const result = await restoreSession(
    null,
    async () => null,
    async () => {
      validationCalls += 1;
      return { valid: true };
    }
  );

  assert.equal(result, null);
  assert.equal(validationCalls, 0);
});
