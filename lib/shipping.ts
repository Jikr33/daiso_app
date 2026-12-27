import type { Language } from '@/lib/i18n';
import type { FreightType } from '@/lib/types';

/**
 * Shipping methods (DAISO-SHIPPING-PAY-ARRIVAL-2026-12-26)
 * ========================================================
 * Method set and bilingual labels are taken from the Cream reference
 * (cream_outlet/supabase/functions/_shared/money.ts SHIPPING_RAW_FALLBACK,
 * read-only): air_freight, express_land_freight, regular_land_freight and the
 * domestic "delivery" row. The live place_order RPC accepts freight types
 * 'land' | 'air' | 'express_land' (express added owner-approved), so:
 *
 * - air_freight          -> freightType 'air'           (orderable)
 * - regular_land_freight -> freightType 'land'          (orderable)
 * - express_land_freight -> freightType 'express_land'  (orderable)
 * - Cream's domestic "delivery" row (city-tier UB pricing, mongol/hunnu_mur
 *   brands) has no equivalent in Daiso's international land/air model and is
 *   intentionally not carried over.
 *
 * Money rule (owner decision for this contract): the shipping fee is NOT
 * charged at checkout. Every method shows 0 MNT now; the real shipping cost is
 * calculated and PAID AT ARRIVAL in Mongolia, in all UI languages. The prod
 * shipping_rates rows back this with fee_mnt = 0 so place_order keeps working.
 */

export type ShippingMethodId =
  | 'air_freight'
  | 'express_land_freight'
  | 'regular_land_freight';

export type DaisoShippingMethod = {
  /** Stable id, verbatim from the Cream shipping table. */
  id: ShippingMethodId;
  /** Live place_order freight type, or null when the RPC cannot take it yet. */
  freightType: FreightType | null;
  labelEn: string;
  labelMn: string;
  labelKo: string;
  etaEn: string;
  etaMn: string;
  etaKo: string;
  /** Charged at checkout: always 0 (pay at arrival instead). */
  feeNowMnt: number;
  /** False while the live place_order RPC has no matching freight type. */
  available: boolean;
};

export const DAISO_SHIPPING_METHODS: readonly DaisoShippingMethod[] = [
  {
    id: 'air_freight',
    freightType: 'air',
    labelEn: 'Air freight',
    labelMn: 'Агаарын ачаа',
    labelKo: '항공 배송',
    etaEn: '6-10 days',
    etaMn: '6-10 хоногт',
    etaKo: '6-10일',
    feeNowMnt: 0,
    available: true,
  },
  {
    id: 'regular_land_freight',
    freightType: 'land',
    labelEn: 'Regular land freight',
    labelMn: 'Энгийн газрын ачаа',
    labelKo: '일반 육상 배송',
    etaEn: 'About 1 month',
    etaMn: '1 сар хүртэл',
    etaKo: '약 1개월',
    feeNowMnt: 0,
    available: true,
  },
  {
    id: 'express_land_freight',
    freightType: 'express_land',
    labelEn: 'Land express freight',
    labelMn: 'Газрын экспрэсс ачаа',
    labelKo: '익스프레스 육상 배송',
    etaEn: '11-15 days',
    etaMn: '11-15 хоногт',
    etaKo: '11-15일',
    feeNowMnt: 0,
    available: true,
  },
] as const;

/** Methods the checkout may offer right now. */
export function availableShippingMethods(): DaisoShippingMethod[] {
  return DAISO_SHIPPING_METHODS.filter((method) => method.available);
}

/** Resolves the method behind an order's recorded freight type. */
export function shippingMethodForFreight(
  freightType: FreightType | null | undefined,
): DaisoShippingMethod | null {
  if (!freightType) return null;
  return (
    DAISO_SHIPPING_METHODS.find((method) => method.freightType === freightType) ??
    null
  );
}

/** Display label for a method in the UI language. */
export function methodLabel(
  method: DaisoShippingMethod,
  language: Language,
): string {
  if (language === 'mn') return method.labelMn;
  if (language === 'ko') return method.labelKo;
  return method.labelEn;
}

/** ETA text for a method in the UI language. */
export function methodEta(
  method: DaisoShippingMethod,
  language: Language,
): string {
  if (language === 'mn') return method.etaMn;
  if (language === 'ko') return method.etaKo;
  return method.etaEn;
}

/**
 * The pay-at-arrival marker. Always returned as a single trilingual string so
 * order snapshots show ALL languages regardless of the UI language.
 */
export const PAY_AT_ARRIVAL_BOTH =
  'Pay at arrival · Хүргэлт ирэхдээ төлнө · 도착 시 결제';

export function payAtArrivalLabel(language: Language): string {
  if (language === 'mn') return 'Хүргэлт ирэхдээ төлнө';
  if (language === 'ko') return '도착 시 결제';
  return 'Pay at arrival';
}

/** Price-calculated note in the UI language. */
export function priceCalculatedLabel(language: Language): string {
  if (language === 'mn') return 'Үнэ хүргэлт ирэхдээ тооцогдоно';
  if (language === 'ko') return '가격은 도착 시 계산됩니다';
  return 'Price calculated at arrival';
}
