import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncOrders } from '../src/sync.js';

const fakeOrder = (id) => ({
  id,
  status: 'processing',
  currency: 'GBP',
  total: '20.00',
  date_created: '2026-01-15T10:30:00',
  date_modified: '2026-01-15T10:31:00',
  billing: { first_name: 'Alex', last_name: 'Example', email: 'alex@example.com' },
  line_items: [
    { product_id: 42, sku: 'DEMO-MUG-001', name: 'Demo Mug', quantity: 1, total: '20.00' },
  ],
});

test('syncs orders through the injected sender', async () => {
  const sent = [];
  const result = await syncOrders([fakeOrder(1), fakeOrder(2)], async (payload, key) => {
    sent.push({ payload, key });
  });

  assert.equal(result.synced.length, 2);
  assert.equal(result.skipped.length, 0);
  assert.equal(result.failed.length, 0);
  assert.equal(sent[0].payload.external_id, 'woo-order-1');
  assert.match(sent[0].key, /^woo-1-/);
});

test('duplicate order versions are skipped on a second run', async () => {
  const seenKeys = new Set();
  let sendCount = 0;
  const send = async () => {
    sendCount++;
  };

  await syncOrders([fakeOrder(1)], send, seenKeys);
  const second = await syncOrders([fakeOrder(1)], send, seenKeys);

  assert.equal(sendCount, 1); // sender was not called again
  assert.equal(second.skipped.length, 1);
  assert.equal(second.skipped[0].reason, 'duplicate');
});

test('a failed send is classified and not marked as seen', async () => {
  const seenKeys = new Set();
  const failingSend = async () => {
    const error = new Error('Service unavailable');
    error.status = 503;
    throw error;
  };

  const result = await syncOrders([fakeOrder(1)], failingSend, seenKeys);

  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0].retryable, true);
  assert.equal(result.failed[0].category, 'server_error');
  assert.equal(seenKeys.size, 0); // so a later retry is still allowed
});

test('one bad order does not stop the rest of the batch', async () => {
  const send = async (payload) => {
    if (payload.external_id === 'woo-order-2') {
      const error = new Error('Bad request');
      error.status = 400;
      throw error;
    }
  };

  const result = await syncOrders([fakeOrder(1), fakeOrder(2), fakeOrder(3)], send);

  assert.equal(result.synced.length, 2);
  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0].retryable, false);
});
