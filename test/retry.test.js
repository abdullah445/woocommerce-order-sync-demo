import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyError, backoffDelayMs } from '../src/retry.js';

test('5xx server errors are retryable', () => {
  assert.deepEqual(classifyError({ status: 503 }), {
    retryable: true,
    category: 'server_error',
    status: 503,
  });
});

test('429 rate limiting is retryable', () => {
  assert.equal(classifyError({ status: 429 }).retryable, true);
  assert.equal(classifyError({ status: 429 }).category, 'rate_limited');
});

test('network errors (no status) are retryable', () => {
  assert.deepEqual(classifyError(new Error('ECONNRESET')), {
    retryable: true,
    category: 'network',
    status: null,
  });
});

test('4xx client errors are not retryable', () => {
  for (const status of [400, 401, 404, 422]) {
    assert.equal(classifyError({ status }).retryable, false, `status ${status}`);
    assert.equal(classifyError({ status }).category, 'client_error');
  }
});

test('backoff doubles each attempt and caps at 60s', () => {
  assert.equal(backoffDelayMs(1), 1000);
  assert.equal(backoffDelayMs(2), 2000);
  assert.equal(backoffDelayMs(3), 4000);
  assert.equal(backoffDelayMs(20), 60_000);
});

test('backoff rejects invalid attempts', () => {
  assert.throws(() => backoffDelayMs(0), /positive integer/);
});
