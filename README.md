# WooCommerce Order Sync Demo

A small Node.js demo of the logic behind syncing WooCommerce orders to a CRM:
mapping an order to a CRM payload, generating idempotency keys so retries
don't create duplicates, and classifying failures as retryable or not.

## The problem

Order sync sounds trivial — "POST each new order to the CRM" — until reality
arrives: webhooks fire twice, a worker crashes after sending but before
recording success, the CRM rate-limits you (429), or it rejects a payload
(400) that will never succeed no matter how often you retry it. A reliable
sync needs three things: a clean mapping between the two systems' data
shapes, a way to recognise "I already sent this exact order version"
(idempotency), and a policy for which failures deserve a retry.

## Demo scope — what this is and is not

**This is an original demo project.** It contains no client code and no real
customer or order data — every order, name, and email (`example.com`) in the
examples and tests is fake. It is **not production software**:

- It makes **no network calls** and needs no API keys. The "CRM" is an
  injected function; in the example and tests it's an in-memory fake.
- The input shape follows WooCommerce's REST API order object, and the CRM
  payload shape is invented for this demo.
- There is no persistence: the set of already-synced idempotency keys lives in
  memory and is passed in by the caller. A real system would store it in a
  database.
- **Zero external dependencies** — only Node's standard library
  (`node:crypto`, `node:test`, `node:assert`).

## How it works

| Module                | Responsibility                                                        |
| --------------------- | --------------------------------------------------------------------- |
| `src/orderMapper.js`  | WooCommerce-shaped order → CRM payload. Money becomes integer minor units (pence/cents) to avoid float rounding; statuses are translated (`processing` → `paid_processing`, etc.); missing SKUs fall back to `product-<id>`. |
| `src/idempotency.js`  | Deterministic key (`woo-<id>-<sha256 prefix>`) from order id + status + modified date + total. Same order version → same key (duplicate, skip). Updated order → new key (sync again). |
| `src/retry.js`        | Classifies errors: 429 / 5xx / network = retryable; other 4xx = not retryable. Plus capped exponential backoff (1s, 2s, 4s … 60s). |
| `src/sync.js`         | Orchestrates a batch: skip duplicates, map, send via the injected sender, record synced/skipped/failed. A key is only marked "seen" **after** a successful send, and one bad order never stops the batch. |
| `src/index.js`        | Public exports.                                                       |

The sender is injected (`syncOrders(orders, send, seenKeys)`) rather than
hard-coded, which is what makes the whole flow testable offline: production
code would pass an HTTP POST function; tests pass a fake.

## Running it

Requires Node.js 18+ (uses the built-in `node:test` runner). No `npm install`
needed — there are no dependencies.

```bash
# Run the demo with fake orders (syncs once, then shows duplicates skipped)
node examples/run-demo.js
# or: npm run demo

# Run the tests
node --test
# or: npm test
```

Tests cover the mapper (including SKU fallback and validation), idempotency
key stability/change, retry classification for 429/5xx/4xx/network errors,
backoff timing, duplicate skipping, failure handling, and batch resilience.

## Architecture

```
src/
  orderMapper.js    Pure mapping + input validation
  idempotency.js    Deterministic idempotency keys (SHA-256)
  retry.js          Error classification + exponential backoff
  sync.js           Batch orchestration with injected sender
  index.js          Public API
test/               node:test suites, one per module
examples/
  fake-orders.json  Two fake WooCommerce-shaped orders
  run-demo.js       Runnable end-to-end demo against a fake in-memory CRM
```

Design choices worth noting:

- **Pure functions + injected I/O.** Mapping, keys, and classification have no
  side effects; the only side effect (sending) is a parameter. That keeps the
  interesting logic unit-testable without mocks of HTTP libraries.
- **Mark seen only after success.** If sending throws, the order stays
  eligible for a later retry instead of being silently dropped.
- **Failures are data, not exceptions.** `syncOrders` returns
  `{ synced, skipped, failed }` with a retryable flag per failure, so the
  caller decides scheduling policy.

## Next steps (if this were taken further)

- Real WooCommerce webhook receiver with signature verification, and a real
  CRM HTTP client as the injected sender.
- Persist seen idempotency keys (database unique index) and a retry queue
  with the backoff policy applied, plus a dead-letter list for non-retryable
  failures.
- Jitter on backoff delays, and honouring `Retry-After` on 429 responses.
- Handling refunds/partial updates and customer de-duplication by email.
- Structured logging/metrics per sync run.

## AI-assisted disclosure

This demo was built with AI assistance (Muse) at my direction: I specified the
scope, the WooCommerce-to-CRM scenario, and the requirement that it use fake
data only with no real API calls, and I reviewed the resulting code and tests.
It is original demo code written for this repository — it is not copied from,
and does not contain, any client project. I can explain how every part of it
works.

## License

[MIT](LICENSE) © 2026 Abdullah Khan
