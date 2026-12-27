/**
 * Orders refresh/cache logic (DAISO-REWRITE-01-GUEST-AUTH-ORDERS-2026-12-26).
 *
 * Pure functions only, ported from Cream's orders refresh pipeline and
 * adapted to Daiso's RPC shape (`get_my_orders(p_device_id, p_statuses)`).
 * lib/api.ts consumes these; keeping them pure makes the merge/dedupe/expiry
 * rules unit-testable without a database.
 */
import type { MyOrder, MyOrderItem } from '@/lib/types';

/**
 * Statuses an order list shows. `null`/omitted statuses on the RPC mean
 * "all statuses" and are used only for the existence/deletion guard.
 * Mirrors lib/order-status.ts keys.
 */
export const MY_ORDER_STATUSES = [
  'awaiting_payment',
  'payment_reported',
  'paid',
  'ready_for_pickup',
  'out_for_delivery',
  'completed',
  'cancelled',
] as const;

/** How long a fetched orders list is served from cache without a refetch. */
export const MY_ORDERS_CACHE_TTL_MS = 60_000;

export type OrdersCache = {
  savedAt: number;
  data: MyOrder[];
};

export type IdentityInput = {
  userId: string | null;
  guestId: string | null;
};

/**
 * Stable cache key for the identity that owns the list. Signed-in identity
 * wins over guest device id (same rule as deviceIdForOrders / server RPC).
 */
export function ordersIdentityKey(identity: IdentityInput): string {
  const userId = identity.userId?.trim();
  if (userId) return `user:${userId}`;
  const guestId = identity.guestId?.trim();
  if (guestId) return `guest:${guestId}`;
  return 'anon:none';
}

/** True when the cache exists and is younger than the TTL. */
export function isOrdersCacheFresh(
  cache: OrdersCache | null,
  now: number,
  ttlMs: number = MY_ORDERS_CACHE_TTL_MS,
): boolean {
  if (!cache || typeof cache.savedAt !== 'number') return false;
  if (!Array.isArray(cache.data)) return false;
  return now - cache.savedAt >= 0 && now - cache.savedAt < ttlMs;
}

/** True when the cache has usable rows, even if stale. */
export function hasUsableOrdersCache(cache: OrdersCache | null): cache is OrdersCache {
  return !!cache && typeof cache.savedAt === 'number' && Array.isArray(cache.data);
}

/**
 * Merge remote rows over a locally cached list, deduped by order_number
 * (Daiso's stable order key — Cream dedupes by order_token, which Daiso does
 * not have). Remote rows win: the server is authoritative for status.
 * Result is sorted newest-first.
 */
export function mergeOrdersById(remote: MyOrder[], local: MyOrder[]): MyOrder[] {
  const byNumber = new Map<string, MyOrder>();
  for (const order of local) {
    if (order && typeof order.order_number === 'string') {
      byNumber.set(order.order_number, order);
    }
  }
  for (const order of remote) {
    if (order && typeof order.order_number === 'string') {
      byNumber.set(order.order_number, order);
    }
  }
  return Array.from(byNumber.values()).sort(
    (a, b) => Date.parse(b.created_at ?? '') - Date.parse(a.created_at ?? ''),
  );
}

function isOrderItem(value: unknown): value is MyOrderItem {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.product_name === 'string' &&
    typeof item.unit_price_mnt === 'number' &&
    typeof item.quantity === 'number'
  );
}

/**
 * Validates one `get_my_orders` row into a MyOrder, or null when the row is
 * unusable (bad shape). The RPC returns order_items as a JSON aggregate.
 */
export function parseGetMyOrdersRow(row: unknown): MyOrder | null {
  if (typeof row !== 'object' || row === null) return null;
  const record = row as Record<string, unknown>;
  if (typeof record.order_number !== 'string' || record.order_number.length === 0) return null;
  if (typeof record.status !== 'string') return null;
  if (record.fulfillment !== 'pickup' && record.fulfillment !== 'delivery') return null;
  if (typeof record.total_mnt !== 'number') return null;
  if (typeof record.created_at !== 'string') return null;
  const items = Array.isArray(record.order_items)
    ? record.order_items.filter(isOrderItem)
    : [];
  return {
    order_number: record.order_number,
    status: record.status,
    fulfillment: record.fulfillment,
    total_mnt: record.total_mnt,
    created_at: record.created_at,
    order_items: items,
  };
}

export function parseGetMyOrdersRows(rows: unknown): MyOrder[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map(parseGetMyOrdersRow)
    .filter((order): order is MyOrder => order !== null);
}

/**
 * PostgREST's "function not found" signature (PGRST202 or the schema-cache
 * message). The refresh path falls back to the plain table select when the
 * get_my_orders RPC is not deployed yet, so pre-migration behaviour is
 * unchanged instead of broken.
 */
export function isRpcMissing(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === 'PGRST202' || error.code === '404') return true;
  const message = (error.message ?? '').toLowerCase();
  return (
    message.includes('could not find the function') ||
    message.includes('schema cache') ||
    message.includes('does not exist')
  );
}
