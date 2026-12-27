import { describe, expect, it } from 'vitest';
import {
  FAVORITES_KEY_PREFIX,
  favoritesKey,
  mergeFavoriteIds,
  removeFavoriteId,
  toggleFavoriteId,
} from '@/lib/favorites';
import { MAX_PER_ORDER, maxPurchasable, clampQuantity } from '@/lib/quantity';

describe('favoritesKey (DAISO-REWRITE-08)', () => {
  it('scopes by user id when signed in, guest id otherwise', () => {
    expect(favoritesKey({ userId: 'u-1', guestId: 'gst-a' })).toBe(
      `${FAVORITES_KEY_PREFIX}.user.u-1`,
    );
    expect(favoritesKey({ userId: null, guestId: 'gst-a' })).toBe(
      `${FAVORITES_KEY_PREFIX}.guest.gst-a`,
    );
    expect(favoritesKey({ userId: null, guestId: null })).toBe(`${FAVORITES_KEY_PREFIX}.anon`);
  });
});

describe('mergeFavoriteIds (merge-on-login, no duplicates)', () => {
  it('unions account and guest lists without duplicates', () => {
    expect(mergeFavoriteIds(['A1', 'A2'], ['A2', 'A3'])).toEqual(['A1', 'A2', 'A3']);
  });

  it('keeps account order first, appends guest-only items after', () => {
    expect(mergeFavoriteIds(['B2', 'B1'], ['B3', 'B1'])).toEqual(['B2', 'B1', 'B3']);
  });

  it('drops empty/whitespace ids and trims', () => {
    expect(mergeFavoriteIds([' A1 ', ''], ['  ', 'A1', 'A2'])).toEqual(['A1', 'A2']);
    expect(mergeFavoriteIds([], [])).toEqual([]);
  });
});

describe('toggle and remove', () => {
  it('toggle adds when absent and removes when present (persistence payload)', () => {
    expect(toggleFavoriteId([], 'A1')).toEqual(['A1']);
    expect(toggleFavoriteId(['A1'], 'A1')).toEqual([]);
    expect(toggleFavoriteId(['A1'], '  A2  ')).toEqual(['A1', 'A2']);
  });

  it('remove deletes only the target item', () => {
    expect(removeFavoriteId(['A1', 'A2', 'A3'], 'A2')).toEqual(['A1', 'A3']);
    expect(removeFavoriteId(['A1'], 'nope')).toEqual(['A1']);
  });

  it('count derives from the persisted list length', () => {
    const persisted = toggleFavoriteId(toggleFavoriteId([], 'A1'), 'A2');
    expect(persisted.length).toBe(2);
  });
});

describe('favorites page quantity clamp reuses the contract-05 stock rules', () => {
  it('clamps to min(MAX_PER_ORDER, known quantity) and disables sold-out', () => {
    expect(maxPurchasable({ sold_out: 0, quantity: 5 })).toBe(5);
    expect(clampQuantity({ sold_out: 0, quantity: 5 }, 8)).toBe(5);
    expect(clampQuantity({ sold_out: 0, quantity: null }, 5000)).toBe(MAX_PER_ORDER);
    expect(maxPurchasable({ sold_out: 0, quantity: 0 })).toBe(0);
    expect(clampQuantity({ sold_out: 1 }, 3)).toBe(0);
  });
});
