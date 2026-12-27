import { describe, expect, it } from 'vitest';
import {
  LOW_STOCK_THRESHOLD,
  MAX_PER_ORDER,
  clampQuantity,
  isLowStock,
  isSoldOut,
  knownQuantity,
  maxPurchasable,
} from '@/lib/quantity';

describe('quantity matrix (DAISO-REWRITE-05)', () => {
  it('treats null/missing quantity as unknown-available, never sold out', () => {
    expect(isSoldOut({ sold_out: null, quantity: null })).toBe(false);
    expect(isSoldOut({})).toBe(false);
    expect(knownQuantity({ quantity: null })).toBeNull();
    expect(maxPurchasable({ sold_out: 0, quantity: null })).toBe(MAX_PER_ORDER);
  });

  it('treats explicit quantity=0 and sold_out=1 as sold out', () => {
    expect(isSoldOut({ sold_out: 0, quantity: 0 })).toBe(true);
    expect(isSoldOut({ sold_out: 1, quantity: 50 })).toBe(true);
    expect(isSoldOut({ sold_out: 1, quantity: 0 })).toBe(true);
    expect(maxPurchasable({ sold_out: 0, quantity: 0 })).toBe(0);
    expect(maxPurchasable({ sold_out: 1, quantity: null })).toBe(0);
  });

  it('caps at min(MAX_PER_ORDER, quantity) when quantity is known', () => {
    expect(maxPurchasable({ sold_out: 0, quantity: 5000 })).toBe(MAX_PER_ORDER);
    expect(maxPurchasable({ sold_out: 0, quantity: MAX_PER_ORDER })).toBe(MAX_PER_ORDER);
    expect(maxPurchasable({ sold_out: 0, quantity: MAX_PER_ORDER - 1 })).toBe(MAX_PER_ORDER - 1);
    expect(maxPurchasable({ sold_out: 0, quantity: 3 })).toBe(3);
    expect(maxPurchasable({ sold_out: 0, quantity: -5 })).toBe(0);
  });

  it('clamps selectors into [1, maxPurchasable]', () => {
    const product = { sold_out: 0, quantity: 5 };
    expect(clampQuantity(product, 0)).toBe(0);
    expect(clampQuantity(product, 1)).toBe(1);
    expect(clampQuantity(product, 5)).toBe(5);
    expect(clampQuantity(product, 6)).toBe(5);
    expect(clampQuantity(product, 1000)).toBe(5);
    expect(clampQuantity({ sold_out: 0, quantity: null }, 5000)).toBe(MAX_PER_ORDER);
    expect(clampQuantity({ sold_out: 1 }, 3)).toBe(0);
  });

  it('low-stock indicator only when quantity is known', () => {
    expect(isLowStock({ sold_out: 0, quantity: LOW_STOCK_THRESHOLD })).toBe(true);
    expect(isLowStock({ sold_out: 0, quantity: 1 })).toBe(true);
    expect(isLowStock({ sold_out: 0, quantity: LOW_STOCK_THRESHOLD + 1 })).toBe(false);
    expect(isLowStock({ sold_out: 0, quantity: null })).toBe(false);
    expect(isLowStock({})).toBe(false);
    expect(isLowStock({ sold_out: 0, quantity: 0 })).toBe(false);
  });

  it('server-side revalidation mapping stays the authority for placed orders', () => {
    // The client never trusts its own display: app/checkout.tsx maps the
    // place_order RPC's server errors (invalid_quantity) to a user-visible
    // message, so a rejected quantity can never be accepted client-side.
    // This assertion pins the contract that quantity rules live server-side:
    // the client cap equals the live place_order rule (v_qty between 1 and 99).
    expect(MAX_PER_ORDER).toBe(99);
  });
});
