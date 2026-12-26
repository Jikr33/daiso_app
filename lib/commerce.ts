/**
 * Option B commerce helpers (DAISO-OPTION-B-NORMALIZED-2026-12-26).
 *
 * Pure functions only, so they are testable without a database: the price,
 * label, availability and RPC-payload rules for product variants live here,
 * once, and lib/api.ts consumes them.
 */
import type { CartItem, ProductVariant } from '@/lib/types';

/** "size / color" label for a variant; empty parts are skipped. */
export function variantLabel(variant: Pick<ProductVariant, 'size' | 'color_en'>): string {
  return [variant.size, variant.color_en]
    .map((part) => part?.trim() || '')
    .filter(Boolean)
    .join(' / ');
}

/**
 * Unit price (KRW) for a variant line: the variant price when set, else the
 * product base price (variants may leave price_krw NULL to inherit it). The
 * caller converts KRW to MNT with the exchange rate, like the live place_order.
 */
export function resolveUnitPriceKrw(
  variant: Pick<ProductVariant, 'price_krw'>,
  fallbackKrw: number,
): number {
  return typeof variant.price_krw === 'number' && variant.price_krw >= 0
    ? variant.price_krw
    : fallbackKrw;
}

/** A variant can be bought when active and stocked for the wanted quantity. */
export function isVariantPurchasable(
  variant: Pick<ProductVariant, 'is_active' | 'stock'>,
  quantity: number,
): boolean {
  return variant.is_active && variant.stock >= quantity;
}

/**
 * CartItem list -> place_order RPC payload. variant_id is only included when
 * set, so legacy RPCs (pre-Option B) receive exactly the old shape and ignore
 * nothing; new RPCs treat a missing variant_id as the legacy single-variant
 * product line.
 */
export function buildPlaceOrderItems(
  items: CartItem[],
): Array<{ product_id: string; quantity: number; variant_id?: string }> {
  return items.map((item) =>
    item.variantId
      ? { product_id: item.productId, quantity: item.quantity, variant_id: item.variantId }
      : { product_id: item.productId, quantity: item.quantity },
  );
}
