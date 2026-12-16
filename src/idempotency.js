import { createHash } from 'node:crypto';

/**
 * Builds a deterministic idempotency key for one version of an order.
 *
 * Why: sync jobs get retried — webhooks fire twice, workers crash after
 * sending but before recording success. If the same order version always
 * produces the same key, the receiving system (or our own seen-keys store)
 * can recognise the duplicate and skip it instead of creating two CRM
 * records.
 *
 * The key includes date_modified and status, so a genuinely updated order
 * (e.g. processing -> completed) produces a new key and does sync again,
 * while an exact re-send of the same version does not.
 */
export function createIdempotencyKey(order) {
  const material = [
    order.id,
    order.status,
    order.date_modified ?? order.date_created ?? '',
    order.total,
  ].join(':');

  const digest = createHash('sha256').update(material).digest('hex');
  return `woo-${order.id}-${digest.slice(0, 16)}`;
}
