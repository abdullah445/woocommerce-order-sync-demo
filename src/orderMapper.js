/**
 * Maps a WooCommerce-shaped order object to a fake CRM payload.
 *
 * Pure function: no network, no database. The field names on the left follow
 * the shape of WooCommerce's REST API order object; the CRM shape on the
 * right is invented for this demo.
 */

const STATUS_MAP = {
  pending: 'awaiting_payment',
  processing: 'paid_processing',
  'on-hold': 'on_hold',
  completed: 'fulfilled',
  cancelled: 'cancelled',
  refunded: 'refunded',
  failed: 'payment_failed',
};

export function mapOrderToCrm(order) {
  validateOrder(order);

  return {
    external_id: `woo-order-${order.id}`,
    source: 'woocommerce-demo',
    status: STATUS_MAP[order.status] ?? 'unknown',
    currency: order.currency,
    // Money as integer minor units (pence/cents) avoids float rounding
    // surprises when the CRM stores or sums amounts.
    total_minor_units: Math.round(Number(order.total) * 100),
    customer: {
      email: order.billing.email.trim().toLowerCase(),
      first_name: order.billing.first_name ?? '',
      last_name: order.billing.last_name ?? '',
    },
    line_items: order.line_items.map((item) => ({
      sku: item.sku || `product-${item.product_id}`,
      name: item.name,
      quantity: item.quantity,
      line_total_minor_units: Math.round(Number(item.total) * 100),
    })),
    placed_at: order.date_created,
  };
}

function validateOrder(order) {
  if (!order || typeof order !== 'object') {
    throw new TypeError('order must be an object');
  }
  if (!Number.isInteger(order.id)) {
    throw new TypeError('order.id must be an integer');
  }
  if (!order.billing?.email) {
    throw new TypeError('order.billing.email is required');
  }
  if (!Array.isArray(order.line_items)) {
    throw new TypeError('order.line_items must be an array');
  }
  if (Number.isNaN(Number(order.total))) {
    throw new TypeError('order.total must be numeric');
  }
}
