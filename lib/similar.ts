/**
 * Similar-products selection (DAISO-REWRITE-07-SIMILAR-PRODUCTS).
 *
 * Pure, no React, no network: derives similar items from the local catalogue
 * exactly like Cream's lib/similarProducts.ts deriveSimilar, adapted to the
 * Daiso schema (no brand field).
 *
 * Selection order (stated per contract):
 *   1. Same categoryLargeCd (tier 1) outranks price-band-only (tier 2).
 *   2. Within a tier: in-stock first (sold-out is NOT excluded entirely, only
 *      deprioritised out of the top slots), then absolute price distance to
 *      the current product, then catalogue position as deterministic tiebreak.
 *   3. The current product is always excluded. Never shuffles.
 */

import { inStock } from '@/lib/catalog';
import type { Product } from '@/lib/types';

export const SIMILAR_LIMIT = 12;
/** Price-band candidates may differ from the current price by this ratio. */
export const PRICE_BAND_RATIO = 0.3;

export type SimilarProduct = {
  product: Product;
  reason: 'category' | 'price-band';
};

export type SimilarPage = {
  items: SimilarProduct[];
  hasMore: boolean;
};

function priceDistance(a: number, b: number): number {
  return Math.abs(a - b);
}

/**
 * Page of similar products for `current` from the catalogue.
 * `offset` supports the explicit load-more pagination; a stable input list
 * yields a stable page (no shuffle).
 */
export function selectSimilarProducts(
  current: Product,
  catalogue: Product[],
  options: { limit?: number; offset?: number } = {},
): SimilarPage {
  const limit = Math.max(1, options.limit ?? SIMILAR_LIMIT);
  const offset = Math.max(0, options.offset ?? 0);

  const currentPrice = current.price;

  type Candidate = {
    product: Product;
    reason: SimilarProduct['reason'];
    priceDist: number;
    position: number;
  };

  const candidates: Candidate[] = [];
  catalogue.forEach((product, position) => {
    if (product.product_id === current.product_id) return;
    const sameCategory =
      current.categoryLargeCd !== null &&
      product.categoryLargeCd !== null &&
      product.categoryLargeCd === current.categoryLargeCd;
    const inBand = priceDistance(product.price, currentPrice) <= currentPrice * PRICE_BAND_RATIO;
    if (!sameCategory && !inBand) return;
    candidates.push({
      product,
      reason: sameCategory ? 'category' : 'price-band',
      priceDist: priceDistance(product.price, currentPrice),
      position,
    });
  });

  candidates.sort((a, b) => {
    if (a.reason !== b.reason) return a.reason === 'category' ? -1 : 1;
    const aStock = inStock(a.product) ? 0 : 1;
    const bStock = inStock(b.product) ? 0 : 1;
    if (aStock !== bStock) return aStock - bStock;
    if (a.priceDist !== b.priceDist) return a.priceDist - b.priceDist;
    return a.position - b.position;
  });

  const items = candidates.slice(offset, offset + limit).map((candidate) => ({
    product: candidate.product,
    reason: candidate.reason,
  }));
  return { items, hasMore: offset + items.length < candidates.length };
}
