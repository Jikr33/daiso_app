/**
 * Purchasable-quantity rules (DAISO-REWRITE-05-QUANTITY-STOCK).
 *
 * Source of truth is products.quantity from the server. Pure functions so the
 * full matrix (null / 0 / soldOut / >=99 / <99) is unit-testable without
 * React Native or the database.
 *
 * Rules:
 * - null/missing quantity means stock is UNKNOWN (available), not zero.
 * - Explicit quantity === 0, or sold_out === 1, means sold out.
 * - Max purchasable per order = min(MAX_PER_ORDER, quantity) when quantity is
 *   known, else MAX_PER_ORDER. Sold-out products are 0.
 * - MAX_PER_ORDER is 99, matching the live place_order RPC server rule
 *   (v_qty NOT BETWEEN 1 AND 99 => invalid_quantity).
 * - Low-stock indicator shows ONLY when quantity is actually known.
 */

export type StockLike = {
  sold_out?: number | null;
  quantity?: number | null;
};

/** Hard cap per order regardless of stock (matches live place_order rule). */
export const MAX_PER_ORDER = 99;

/** Low-stock badge threshold (only evaluated when quantity is known). */
export const LOW_STOCK_THRESHOLD = 10;

/** Sold out only on an explicit signal; unknown quantity is NOT sold out. */
export function isSoldOut(product: StockLike): boolean {
  if ((product.sold_out ?? 0) === 1) return true;
  return product.quantity === 0;
}

/** Known stock quantity, or null when unknown (null/undefined/non-number). */
export function knownQuantity(product: StockLike): number | null {
  return typeof product.quantity === 'number' ? product.quantity : null;
}

/**
 * Max purchasable per order: min(MAX_PER_ORDER, quantity) when quantity is
 * known, else MAX_PER_ORDER; 0 when sold out. Never negative.
 */
export function maxPurchasable(product: StockLike): number {
  if (isSoldOut(product)) return 0;
  const known = knownQuantity(product);
  if (known === null) return MAX_PER_ORDER;
  return Math.max(0, Math.min(MAX_PER_ORDER, known));
}

/** Clamp a desired quantity into [1, maxPurchasable]; 0 stays 0 (means "none"). */
export function clampQuantity(product: StockLike, desired: number): number {
  if (desired <= 0) return 0;
  return Math.min(Math.max(Math.round(desired), 1), maxPurchasable(product));
}

/** Low stock badge only when quantity is known and within the threshold. */
export function isLowStock(product: StockLike): boolean {
  const known = knownQuantity(product);
  if (known === null) return false;
  return known > 0 && known <= LOW_STOCK_THRESHOLD;
}
