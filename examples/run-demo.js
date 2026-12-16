/**
 * Runnable demo with fake data only — no network calls.
 * Run: node examples/run-demo.js   (or: npm run demo)
 */
import { readFile } from 'node:fs/promises';
import { syncOrders } from '../src/index.js';

const orders = JSON.parse(
  await readFile(new URL('./fake-orders.json', import.meta.url), 'utf8')
);

// Fake CRM: just records what it receives, in memory.
const received = [];
const fakeCrmSend = async (payload, idempotencyKey) => {
  received.push({ idempotencyKey, payload });
};

const seenKeys = new Set();

// First run: both fake orders sync.
const first = await syncOrders(orders, fakeCrmSend, seenKeys);
console.log('First run:', JSON.stringify(first, null, 2));

// Second run with the same orders and the same seen-keys set: both are
// recognised as duplicates and skipped — this is the idempotency behaviour.
const second = await syncOrders(orders, fakeCrmSend, seenKeys);
console.log('Second run (duplicates skipped):', JSON.stringify(second, null, 2));

console.log('\nPayloads the fake CRM received:');
console.log(JSON.stringify(received, null, 2));
