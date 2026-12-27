import type { Language } from '@/lib/i18n';
import { isSoldOut } from '@/lib/quantity';
import type { Product } from '@/lib/types';

export const PAGE_SIZE = 24;

/** KRW -> MNT. `rate` must be a real exchange rate (never 0). */
export function priceMnt(product: Pick<Product, 'price'>, rate: number): number {
  return Math.round(product.price * rate);
}

/** DAISO-REWRITE-05: stock = explicit sold_out flag OR explicit quantity=0.
 *  Unknown quantity (null/missing) is still in stock. */
export function inStock(product: Pick<Product, 'sold_out' | 'quantity'>): boolean {
  return !isSoldOut(product);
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

/**
 * Translated category names (DAISO-APP-CHANGES-2026-12-26). English and
 * Mongolian are the customer-facing translations of the live Korean names;
 * Korean reuses CATEGORY_NAME_KO so every language resolves from here and the
 * fallback-to-code case never happens.
 */
export const CATEGORY_LABELS: Record<string, { en: string; mn: string; ko: string }> = {
  A: { en: 'Tools & Electrical', mn: 'Багаж/Цахилгаан', ko: '공구/전기' },
  B: { en: 'Leisure & Hobby', mn: 'Амралт/Хобби', ko: '레저/취미' },
  C: { en: 'Stationery & Fancy', mn: 'Бичиг хэрэг/Пэнси', ko: '문구/팬시' },
  D: { en: 'Beauty & Personal Care', mn: 'Гоо сайхан/Хувийн арчилгаа', ko: '뷰티/퍼스널케어' },
  E: { en: 'Storage & Organization', mn: 'Хадгалалт/Эрэмбэ', ko: '수납/정리' },
  F: { en: 'Food & Beverages', mn: 'Хүнс/Ундаа', ko: '식품/음료' },
  G: { en: 'Bath & Cleaning', mn: 'Угаалгуур/Цэвэрлэгээ', ko: '욕실/청소' },
  H: { en: 'Interior & Decor', mn: 'Интерьер/Декор', ko: '인테리어/소품' },
  I: { en: 'Cooking & Dining', mn: 'Хоол хийх/Хооллолт', ko: '조리/식사' },
  NEW: { en: 'New', mn: 'Шинэ', ko: '신상' },
};

export function categoryLabel(code: string, language: Language, nameKo?: string): string {
  const labels = CATEGORY_LABELS[code];
  const translated = labels ? labels[language] : undefined;
  if (translated) return translated;
  return nameKo ?? CATEGORY_NAME_KO[code] ?? code;
}
