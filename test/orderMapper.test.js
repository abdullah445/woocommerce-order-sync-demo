import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapOrderToCrm } from '../src/orderMapper.js';

const fakeOrder = {
  id: 1001,
  status: 'processing',
  currency: 'GBP',
  total: '59.98',
  date_created: '2026-01-15T10:30:00',
  date_modified: '2026-01-15T10:31:00',
  billing: { first_name: 'Alex', last_name: 'Example', email: 'Alex.Example@example.com' },
  line_items: [
    { product_id: 42, sku: 'DEMO-MUG-001', name: 'Demo Mug', quantity: 2, total: '39.98' },
    { product_id: 43, sku: '', name: 'Demo T-Shirt', quantity: 1, total: '20.00' },
  ],
};

test('maps a WooCommerce-shaped order to a CRM payload', () => {
  const payload = mapOrderToCrm(fakeOrder);
  assert.equal(payload.external_id, 'woo-order-1001');
  assert.equal(payload.status, 'paid_processing');
  assert.equal(payload.currency, 'GBP');
  assert.equal(payload.total_minor_units, 5998);
  assert.equal(payload.customer.email, 'alex.example@example.com'); // lowercased
  assert.equal(payload.line_items.length, 2);
  assert.equal(payload.line_items[0].line_total_minor_units, 3998);
});

test('falls back to product-<id> when SKU is empty', () => {
  const payload = mapOrderToCrm(fakeOrder);
  assert.equal(payload.line_items[1].sku, 'product-43');
});

test('unknown status maps to "unknown" instead of crashing', () => {
  const payload = mapOrderToCrm({ ...fakeOrder, status: 'some-custom-status' });
  assert.equal(payload.status, 'unknown');
});

test('rejects orders without a billing email', () => {
  const bad = { ...fakeOrder, billing: { first_name: 'No', last_name: 'Email' } };
  assert.throws(() => mapOrderToCrm(bad), /billing\.email/);
});
