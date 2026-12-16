import { mapOrderToCrm } from './orderMapper.js';
import { createIdempotencyKey } from './idempotency.js';
import { classifyError } from './retry.js';

/**
 * Syncs orders through an injected `send` function.
 *
 * Dependency injection is the key design choice: this module never talks to
 * a real CRM. In production `send` would be an HTTP POST; in tests and in
 * the example it's a fake in-memory function. That keeps the sync logic —
 * mapping, de-duplication, error classification — fully testable offline.
 *
 * @param {Array<object>} orders  WooCommerce-shaped orders (fake data here).
 * @param {(payload: object, idempotencyKey: string) => Promise<void>} send
 * @param {Set<string>} [seenKeys]  Keys already synced; mutated in place so a
 *                                  caller can persist/reuse it between runs.
 * @returns {Promise<{synced: object[], skipped: object[], failed: object[]}>}
 */
export async function syncOrders(orders, send, seenKeys = new Set()) {
  const synced = [];
  const skipped = [];
  const failed = [];

  for (const order of orders) {
    const idempotencyKey = createIdempotencyKey(order);

    if (seenKeys.has(idempotencyKey)) {
      skipped.push({ orderId: order.id, idempotencyKey, reason: 'duplicate' });
      continue;
    }

    try {
      const payload = mapOrderToCrm(order);
      await send(payload, idempotencyKey);
      // Only mark as seen after a successful send: if sending throws, a
      // later retry of the same order must still be allowed through.
      seenKeys.add(idempotencyKey);
      synced.push({ orderId: order.id, idempotencyKey });
    } catch (error) {
      const { retryable, category, status } = classifyError(error);
      failed.push({
        orderId: order.id,
        idempotencyKey,
        retryable,
        category,
        status,
        message: error.message,
      });
    }
  }

  return { synced, skipped, failed };
}
