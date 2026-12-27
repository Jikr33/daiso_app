import { describe, expect, it } from 'vitest';

import {
  availableShippingMethods,
  DAISO_SHIPPING_METHODS,
  methodEta,
  methodLabel,
  payAtArrivalLabel,
  PAY_AT_ARRIVAL_BOTH,
  priceCalculatedLabel,
  shippingMethodForFreight,
} from '@/lib/shipping';

describe('Cream-derived method table', () => {
  it('carries the Cream method ids and bilingual labels verbatim', () => {
    const byId = new Map(DAISO_SHIPPING_METHODS.map((method) => [method.id, method]));
    expect(byId.get('air_freight')).toMatchObject({
      labelEn: 'Air freight',
      labelMn: 'Агаарын ачаа',
      etaEn: '6-10 days',
      etaMn: '6-10 хоногт',
    });
    expect(byId.get('regular_land_freight')).toMatchObject({
      labelEn: 'Regular land freight',
      labelMn: 'Энгийн газрын ачаа',
    });
    expect(byId.get('express_land_freight')).toMatchObject({
      labelEn: 'Land express freight',
      labelMn: 'Газрын экспрэсс ачаа',
    });
  });

  it('maps the orderable methods onto the live place_order freight types', () => {
    const byId = new Map(DAISO_SHIPPING_METHODS.map((method) => [method.id, method]));
    expect(byId.get('air_freight')?.freightType).toBe('air');
    expect(byId.get('regular_land_freight')?.freightType).toBe('land');
    // Express land is orderable: prod place_order accepts 'express_land'.
    expect(byId.get('express_land_freight')?.freightType).toBe('express_land');
    expect(byId.get('express_land_freight')?.available).toBe(true);
  });

  it('charges 0 MNT now for every method (pay at arrival instead)', () => {
    for (const method of DAISO_SHIPPING_METHODS) {
      expect(method.feeNowMnt).toBe(0);
    }
  });

  it('offers every Cream freight method the RPC now supports', () => {
    expect(availableShippingMethods().map((method) => method.id)).toEqual([
      'air_freight',
      'regular_land_freight',
      'express_land_freight',
    ]);
  });
});

describe('freight resolution for order snapshots', () => {
  it('resolves recorded freight types back to Cream method ids', () => {
    expect(shippingMethodForFreight('air')?.id).toBe('air_freight');
    expect(shippingMethodForFreight('land')?.id).toBe('regular_land_freight');
    expect(shippingMethodForFreight('express_land')?.id).toBe('express_land_freight');
  });

  it('returns null for unknown or missing freight types', () => {
    expect(shippingMethodForFreight(null)).toBeNull();
    expect(shippingMethodForFreight(undefined)).toBeNull();
    expect(shippingMethodForFreight('pigeon' as never)).toBeNull();
  });
});

describe('bilingual labels', () => {
  it('labels methods in both UI languages', () => {
    const method = shippingMethodForFreight('air');
    expect(methodLabel(method!, 'en')).toBe('Air freight');
    expect(methodLabel(method!, 'mn')).toBe('Агаарын ачаа');
    expect(methodEta(method!, 'en')).toBe('6-10 days');
    expect(methodEta(method!, 'mn')).toBe('6-10 хоногт');
  });

  it('says "Pay at arrival" in Mongolian, English and Korean', () => {
    expect(payAtArrivalLabel('en')).toBe('Pay at arrival');
    expect(payAtArrivalLabel('mn')).toBe('Хүргэлт ирэхдээ төлнө');
    expect(payAtArrivalLabel('ko')).toBe('도착 시 결제');
    // Snapshot marker: all languages in one fixed string.
    expect(PAY_AT_ARRIVAL_BOTH).toBe('Pay at arrival · Хүргэлт ирэхдээ төлнө · 도착 시 결제');
  });

  it('says the price is calculated at arrival in all languages', () => {
    expect(priceCalculatedLabel('en')).toBe('Price calculated at arrival');
    expect(priceCalculatedLabel('mn')).toBe('Үнэ хүргэлт ирэхдээ тооцогдоно');
    expect(priceCalculatedLabel('ko')).toBe('가격은 도착 시 계산됩니다');
  });

  it('labels methods in Korean too', () => {
    const method = shippingMethodForFreight('air');
    expect(methodLabel(method!, 'ko')).toBe('항공 배송');
    expect(methodEta(method!, 'ko')).toBe('6-10일');
  });
});
