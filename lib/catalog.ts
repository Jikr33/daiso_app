import type { Product } from '@/lib/types';

export const PAGE_SIZE = 24;

/** KRW -> MNT. `rate` must be a real exchange rate (never 0). */
export function priceMnt(product: Pick<Product, 'price'>, rate: number): number {
  return Math.round(product.price * rate);
}

export function inStock(product: Pick<Product, 'sold_out'>): boolean {
  return (product.sold_out ?? 0) === 0;
}

export function canPickup(product: Pick<Product, 'pickupAvailable' | 'onlyPickup'>): boolean {
  return (product.pickupAvailable ?? 0) === 1 || (product.onlyPickup ?? 0) === 1;
}

export function canDeliver(
  product: Pick<Product, 'onlyPickup' | 'deliveryPds' | 'deliveryPickup' | 'deliveryMass'>,
): boolean {
  if ((product.onlyPickup ?? 0) === 1) return false;
  return (
    (product.deliveryPds ?? 0) === 1 ||
    (product.deliveryPickup ?? 0) === 1 ||
    (product.deliveryMass ?? 0) === 1
  );
}

export function productImage(product: Pick<Product, 'image'>): string | null {
  const image = product.image?.trim();
  return image ? image : null;
}

/**
 * Category codes match the distinct values of products.categoryLargeCd in the
 * live database (verified: exactly A-I + NEW, no others, none null).
 */
export const CATEGORY_CODES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'NEW'] as const;

export const CATEGORY_NAME_KO: Record<string, string> = {
  A: '공구/전기',
  B: '레저/취미',
  C: '문구/팬시',
  D: '뷰티/퍼스널케어',
  E: '수납/정리',
  F: '식품/음료',
  G: '욕실/청소',
  H: '인테리어/소품',
  I: '조리/식사',
  NEW: '신상',
};

/** EN/MN labels supplied by the team; until then the live Korean name is shown. */
export const CATEGORY_LABELS: Record<string, { en?: string; mn?: string }> = {
  A: {},
  B: {},
  C: {},
  D: {},
  E: {},
  F: {},
  G: {},
  H: {},
  I: {},
  NEW: {},
};

export function categoryLabel(code: string, language: 'en' | 'mn', nameKo?: string): string {
  const labels = CATEGORY_LABELS[code];
  const translated = labels ? labels[language] : undefined;
  if (translated) return translated;
  return nameKo ?? CATEGORY_NAME_KO[code] ?? code;
}
