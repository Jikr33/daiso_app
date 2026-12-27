import { describe, expect, it } from 'vitest';
import { CATEGORY_CODES, CATEGORY_LABELS, categoryLabel } from '@/lib/catalog';
import { LANGUAGE_OPTIONS, TRANSLATIONS, type Language } from '@/lib/i18n';

// DAISO-APP-CHANGES-2026-12-26 Parts 4 + 5: no missing keys, no empty fallback.

const LANGUAGES: Language[] = ['en', 'mn', 'ko'];

describe('i18n fallback audit', () => {
  it('has the three languages with mn first (default) in the switcher options', () => {
    expect(LANGUAGE_OPTIONS.map((option) => option.value)).toEqual(['mn', 'en', 'ko']);
  });

  it('has the exact same key set in en, mn and ko (no missing keys anywhere)', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    for (const language of LANGUAGES) {
      const keys = Object.keys(TRANSLATIONS[language]).sort();
      expect(keys).toEqual(enKeys);
    }
  });

  it('has a non-empty string for every key in every language', () => {
    for (const language of LANGUAGES) {
      const table = TRANSLATIONS[language] as Record<string, unknown>;
      for (const [key, value] of Object.entries(table)) {
        expect(typeof value === 'string' && value.length > 0, `${language}.${key}`).toBe(true);
      }
    }
  });

  it('translates the pay-at-arrival and price-calculated strings in all languages', () => {
    expect(TRANSLATIONS.en.checkout_pay_at_arrival).toBe('Pay at arrival');
    expect(TRANSLATIONS.mn.checkout_pay_at_arrival).toBe('Хүргэлт ирэхдээ төлнө');
    expect(TRANSLATIONS.ko.checkout_pay_at_arrival).toBe('도착 시 결제');
    expect(TRANSLATIONS.ko.checkout_price_calculated.length).toBeGreaterThan(0);
  });
});

describe('category labels (Part 4)', () => {
  it('covers all 10 live categories with non-empty en/mn/ko names', () => {
    expect(CATEGORY_CODES).toHaveLength(10);
    for (const code of CATEGORY_CODES) {
      const labels = CATEGORY_LABELS[code];
      expect(labels, `labels for ${code}`).toBeDefined();
      for (const language of LANGUAGES) {
        const label = categoryLabel(code, language);
        expect(label.length, `${code} in ${language}`).toBeGreaterThan(0);
        expect(label, `${code} in ${language} must not fall back to the code`).not.toBe(code);
      }
    }
  });

  it('keeps Korean identical to the live Korean names', () => {
    expect(categoryLabel('A', 'ko')).toBe('공구/전기');
    expect(categoryLabel('NEW', 'ko')).toBe('신상');
    expect(categoryLabel('I', 'en')).toBe('Cooking & Dining');
    expect(categoryLabel('E', 'mn')).toBe('Хадгалалт/Эрэмбэ');
  });
});
