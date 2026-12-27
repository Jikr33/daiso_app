import { describe, expect, it } from 'vitest';
import {
  isOrdersCacheFresh,
  hasUsableOrdersCache,
  mergeOrdersById,
  ordersIdentityKey,
  parseGetMyOrdersRow,
  parseGetMyOrdersRows,
  isRpcMissing,
  MY_ORDER_STATUSES,
} from '@/lib/orders';

const order = (overrides: Partial<{
  order_number: string;
  status: string;
  fulfillment: 'pickup' | 'delivery';
  total_mnt: number;
  created_at: string;
  order_items: unknown[];
}> = {}): any => ({
  order_number: 'ORD-001',
  status: 'paid',
  fulfillment: 'pickup',
  total_mnt: 10000,
  created_at: '2026-12-26T12:00:00Z',
  order_items: [],
  ...overrides,
});

describe('isOrdersCacheFresh', () => {
  it('is false for null cache', () => {
    expect(isOrdersCacheFresh(null, 1000)).toBe(false);
  });

  it('is true within TTL', () => {
    const cache = { savedAt: 900, data: [order()] };
    expect(isOrdersCacheFresh(cache, 1000)).toBe(true);
  });

  it('is false after TTL', () => {
    const cache = { savedAt: 100, data: [order()] };
    expect(isOrdersCacheFresh(cache, 1000, 500)).toBe(false);
  });

  it('is false for malformed cache', () => {
    expect(isOrdersCacheFresh({ savedAt: 900 } as any, 1000)).toBe(false);
  });
});

describe('mergeOrdersById', () => {
  it('dedupes by order_number with remote rows winning', () => {
    const local = [order({ order_number: 'ORD-1', status: 'awaiting_payment' })];
    const remote = [order({ order_number: 'ORD-1', status: 'paid' })];
    const merged = mergeOrdersById(remote, local);
    expect(merged).toHaveLength(1);
    expect(merged[0].status).toBe('paid');
  });

  it('keeps local-only and remote-only orders', () => {
    const local = [order({ order_number: 'ORD-1' })];
    const remote = [order({ order_number: 'ORD-2' })];
    const merged = mergeOrdersById(remote, local);
    expect(merged.map((o) => o.order_number).sort()).toEqual(['ORD-1', 'ORD-2']);
  });

  it('sorts newest first', () => {
    const local = [
      order({ order_number: 'ORD-1', created_at: '2026-12-25T00:00:00Z' }),
      order({ order_number: 'ORD-2', created_at: '2026-12-27T00:00:00Z' }),
    ];
    const merged = mergeOrdersById([], local);
    expect(merged[0].order_number).toBe('ORD-2');
    expect(merged[1].order_number).toBe('ORD-1');
  });
});

describe('parseGetMyOrdersRow', () => {
  it('parses a valid row', () => {
    const row = {
      order_number: 'ORD-9',
      status: 'paid',
      fulfillment: 'delivery',
      total_mnt: 5000,
      created_at: '2026-12-26T12:00:00Z',
      order_items: [
        { product_name: 'Widget', unit_price_mnt: 5000, quantity: 1 },
      ],
    };
    const parsed = parseGetMyOrdersRow(row);
    expect(parsed?.order_number).toBe('ORD-9');
    expect(parsed?.order_items).toHaveLength(1);
  });

  it('returns null for invalid rows', () => {
    expect(parseGetMyOrdersRow(null)).toBeNull();
    expect(parseGetMyOrdersRow({})).toBeNull();
    expect(parseGetMyOrdersRow({ order_number: '', status: 'paid' })).toBeNull();
    expect(
      parseGetMyOrdersRow({
        order_number: 'ORD-1',
        status: 'paid',
        fulfillment: 'pickup',
        total_mnt: 'not-a-number',
        created_at: '2026-12-26T12:00:00Z',
        order_items: [],
      }),
    ).toBeNull();
  });
});

describe('parseGetMyOrdersRows', () => {
  it('filters out unusable rows', () => {
    const rows = [
      { order_number: 'ORD-1', status: 'paid', fulfillment: 'pickup', total_mnt: 1, created_at: '2026-12-26T12:00:00Z', order_items: [] },
      { order_number: '', status: 'paid', fulfillment: 'pickup', total_mnt: 1, created_at: '2026-12-26T12:00:00Z', order_items: [] },
      null,
    ];
    const parsed = parseGetMyOrdersRows(rows);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].order_number).toBe('ORD-1');
  });

  it('returns empty array for non-array input', () => {
    expect(parseGetMyOrdersRows(null)).toEqual([]);
    expect(parseGetMyOrdersRows(undefined)).toEqual([]);
    expect(parseGetMyOrdersRows('not-array')).toEqual([]);
  });
});

describe('isRpcMissing', () => {
  it('detects PostgREST function-not-found errors', () => {
    expect(isRpcMissing({ code: 'PGRST202', message: 'could not find the function' })).toBe(true);
    expect(isRpcMissing({ code: '404', message: 'not found' })).toBe(true);
    expect(isRpcMissing({ message: 'schema cache could not find relation' })).toBe(true);
  });

  it('is false for other errors and null', () => {
    expect(isRpcMissing(null)).toBe(false);
    expect(isRpcMissing({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(isRpcMissing({ message: 'network failure' })).toBe(false);
  });
});

describe('MY_ORDER_STATUSES', () => {
  it('includes the guest-visible statuses including pending', () => {
    expect(MY_ORDER_STATUSES).toContain('awaiting_payment');
    expect(MY_ORDER_STATUSES).toContain('paid');
    expect(MY_ORDER_STATUSES).toContain('cancelled');
  });
});

describe('ordersIdentityKey + hasUsableOrdersCache (DAISO-REWRITE-02)', () => {
  it('keys the cache by signed-in user id, falling back to guest id', () => {
    expect(ordersIdentityKey({ userId: 'u-1', guestId: 'gst-a' })).toBe('user:u-1');
    expect(ordersIdentityKey({ userId: null, guestId: 'gst-a' })).toBe('guest:gst-a');
    expect(ordersIdentityKey({ userId: '  ', guestId: null })).toBe('anon:none');
  });

  it('treats whitespace-only ids as absent', () => {
    expect(ordersIdentityKey({ userId: '  u  ', guestId: 'gst-a' })).toBe('user:u');
  });

  it('hasUsableOrdersCache accepts only well-formed caches', () => {
    expect(hasUsableOrdersCache(null)).toBe(false);
    expect(hasUsableOrdersCache({ savedAt: 1, data: [] })).toBe(true);
    expect(hasUsableOrdersCache({ savedAt: 'x', data: [] } as any)).toBe(false);
    expect(hasUsableOrdersCache({ savedAt: 1 } as any)).toBe(false);
  });
});
