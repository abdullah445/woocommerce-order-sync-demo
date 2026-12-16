import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIdempotencyKey } from '../src/idempotency.js';

const order = {
  id: 1001,
  status: 'processing',
  total: '59.98',
  date_created: '2026-01-15T10:30:00',
  date_modified: '2026-01-15T10:31:00',
};

test('same order version always produces the same key', () => {
  assert.equal(createIdempotencyKey(order), createIdempotencyKey({ ...order }));
});

test('key is prefixed with the order id for easy debugging', () => {
  assert.match(createIdempotencyKey(order), /^woo-1001-[0-9a-f]{16}$/);
});

test('an updated order (new status) produces a new key', () => {
  const updated = { ...order, status: 'completed', date_modified: '2026-01-16T09:00:00' };
  assert.notEqual(createIdempotencyKey(order), createIdempotencyKey(updated));
});

test('different orders produce different keys', () => {
  assert.notEqual(
    createIdempotencyKey(order),
    createIdempotencyKey({ ...order, id: 1002 })
  );
});
