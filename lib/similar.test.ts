import { describe, expect, it } from 'vitest';
import { PRICE_BAND_RATIO, SIMILAR_LIMIT, selectSimilarProducts } from '@/lib/similar';
import type { Product } from '@/lib/types';

function product(overrides: Partial<Product> & { product_id: string }): Product {
  return {
    id: overrides.product_id,
    name: `Product ${overrides.product_id}`,
    price: 1000,
    image: null,
    sold_out: 0,
    quantity: null,
    categoryLargeCd: 'A',
    isNew: 0,
    pickupAvailable: 0,
    onlyPickup: 0,
    deliveryPds: 0,
    deliveryPickup: 0,
    deliveryMass: 0,
    ...overrides,
  };
}

const current = product({ product_id: 'cur', price: 1000, categoryLargeCd: 'A' });

describe('selectSimilarProducts (DAISO-REWRITE-07)', () => {
  it('excludes the current product', () => {
    const catalogue = [current, product({ product_id: 'p1' })];
    const { items } = selectSimilarProducts(current, catalogue);
    expect(items.map((item) => item.product.product_id)).toEqual(['p1']);
  });

  it('ranks same-category candidates above price-band-only candidates', () => {
    const catalogue = [
      current,
      product({ product_id: 'band', categoryLargeCd: 'B', price: 1100 }), // price band only
      product({ product_id: 'cat', categoryLargeCd: 'A', price: 5000 }), // category, far price
    ];
    const { items } = selectSimilarProducts(current, catalogue);
    expect(items.map((item) => item.product.product_id)).toEqual(['cat', 'band']);
    expect(items[0].reason).toBe('category');
    expect(items[1].reason).toBe('price-band');
  });

  it('prefers in-stock candidates over sold-out in the top slots', () => {
    const catalogue = [
      current,
      product({ product_id: 'sold', price: 1000, sold_out: 1, quantity: 5 }),
      product({ product_id: 'stock', price: 1300, sold_out: 0 }),
    ];
    const { items } = selectSimilarProducts(current, catalogue);
    expect(items.map((item) => item.product.product_id)).toEqual(['stock', 'sold']);
  });

  it('orders by price distance within a tier and keeps catalogue order as tiebreak', () => {
    const catalogue = [
      current,
      product({ product_id: 'far', price: 2000 }),
      product({ product_id: 'near', price: 1050 }),
      product({ product_id: 'same', price: 1000 }),
      product({ product_id: 'mid', price: 1300 }),
    ];
    const { items } = selectSimilarProducts(current, catalogue);
    // Distance order: same(0) < near(50) < mid(300) < far(1000).
    expect(items.map((item) => item.product.product_id)).toEqual(['same', 'near', 'mid', 'far']);
  });

  it('applies the limit and paginates via offset with hasMore', () => {
    const catalogue = [
      current,
      ...Array.from({ length: SIMILAR_LIMIT + 3 }, (_, index) =>
        product({ product_id: `p${index}`, price: 1000 + index }),
      ),
    ];
    const page1 = selectSimilarProducts(current, catalogue);
    expect(page1.items).toHaveLength(SIMILAR_LIMIT);
    expect(page1.hasMore).toBe(true);
    const page2 = selectSimilarProducts(current, catalogue, {
      offset: SIMILAR_LIMIT,
    });
    expect(page2.items).toHaveLength(3);
    expect(page2.hasMore).toBe(false);
    const page1Ids = page1.items.map((item) => item.product.product_id);
    const page2Ids = page2.items.map((item) => item.product.product_id);
    expect(page1Ids.filter((id) => page2Ids.includes(id))).toEqual([]);
  });

  it('hides nothing silently: no candidates means empty items and hasMore false', () => {
    const catalogue = [
      current,
      product({ product_id: 'other-cat', categoryLargeCd: 'Z', price: 90000 }),
    ];
    const { items, hasMore } = selectSimilarProducts(current, catalogue);
    expect(items).toEqual([]);
    expect(hasMore).toBe(false);
  });

  it('treats explicit quantity=0 as sold out for the stock preference', () => {
    const catalogue = [
      current,
      product({ product_id: 'qty0', price: 1000, sold_out: 0, quantity: 0 }),
      product({ product_id: 'ok', price: 1150, sold_out: 0, quantity: 7 }),
    ];
    const { items } = selectSimilarProducts(current, catalogue);
    expect(items.map((item) => item.product.product_id)).toEqual(['ok', 'qty0']);
  });

  it('price band uses the stated ratio', () => {
    expect(PRICE_BAND_RATIO).toBe(0.3);
  });
});
