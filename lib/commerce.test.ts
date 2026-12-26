import { describe, expect, it } from 'vitest';

import {
  buildPlaceOrderItems,
  isVariantPurchasable,
  resolveUnitPriceKrw,
  variantLabel,
} from '@/lib/commerce';
import type { CartItem, ProductVariant } from '@/lib/types';

const variant = (overrides: Partial<ProductVariant>): ProductVariant => ({
  id: 'v-1',
  product_id: '1234567',
  sku: null,
  size: null,
  color_en: null,
  color_mn: null,
  price_krw: null,
  stock: 0,
  image_url: null,
  is_active: true,
  sort_order: 0,
  ...overrides,
});

describe('variantLabel', () => {
  it('joins size and color with a slash', () => {
    expect(variantLabel({ size: 'Large', color_en: 'Beige' })).toBe('Large / Beige');
  });

  it('keeps only the parts that exist', () => {
    expect(variantLabel({ size: 'Large', color_en: null })).toBe('Large');
    expect(variantLabel({ size: null, color_en: 'Beige' })).toBe('Beige');
  });

  it('trims and skips blank parts', () => {
    expect(variantLabel({ size: '  ', color_en: ' Beige ' })).toBe('Beige');
    expect(variantLabel({ size: '', color_en: null })).toBe('');
  });
});

describe('resolveUnitPriceKrw', () => {
  it('uses the variant price when set', () => {
    expect(resolveUnitPriceKrw({ price_krw: 12500 }, 8900)).toBe(12500);
  });

  it('inherits the product base price when the variant price is null', () => {
    expect(resolveUnitPriceKrw({ price_krw: null }, 8900)).toBe(8900);
  });

  it('treats a negative variant price as unset', () => {
    expect(resolveUnitPriceKrw({ price_krw: -5 }, 8900)).toBe(8900);
  });
});

describe('isVariantPurchasable', () => {
  it('allows an active variant with enough stock', () => {
    expect(isVariantPurchasable({ is_active: true, stock: 3 }, 2)).toBe(true);
  });

  it('rejects when stock is below the wanted quantity', () => {
    expect(isVariantPurchasable({ is_active: true, stock: 1 }, 2)).toBe(false);
  });

  it('rejects an inactive variant even with stock', () => {
    expect(isVariantPurchasable({ is_active: false, stock: 9 }, 1)).toBe(false);
  });
});

describe('buildPlaceOrderItems', () => {
  it('includes variant_id only when the cart line carries one', () => {
    const items: CartItem[] = [
      { productId: '1234567', variantId: 'v-1', quantity: 2 },
      { productId: '7654321', quantity: 3 },
    ];
    expect(buildPlaceOrderItems(items)).toEqual([
      { product_id: '1234567', quantity: 2, variant_id: 'v-1' },
      { product_id: '7654321', quantity: 3 },
    ]);
  });

  it('keeps the legacy payload shape for carts without variants', () => {
    const items: CartItem[] = [{ productId: '1234567', quantity: 1 }];
    const payload = buildPlaceOrderItems(items);
    expect(payload).toEqual([{ product_id: '1234567', quantity: 1 }]);
    expect('variant_id' in payload[0]).toBe(false);
  });
});
