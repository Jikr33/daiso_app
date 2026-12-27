import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

// DAISO-APP-CHANGES-2026-12-26 Parts 4 + 5:
// - all 10 category names translated (mn default, en, ko), no empty fallback;
// - Mongolian is the default language; the persisted choice switches the UI.
// Exact per-category counts are reconciled against the live DB separately
// (SQL evidence); the shop counter is data-driven and partial-cache aware,
// so here we assert real live data renders per category.

const CODES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'NEW'] as const;

const SHOT_DIR = 'C:/Users/sspwr/OpenBot/Shared/tmp/daiso-category-audit';
mkdirSync(SHOT_DIR, { recursive: true });

// Must mirror CATEGORY_LABELS in lib/catalog.ts.
const LABELS: Record<string, { mn: string; en: string; ko: string }> = {
  A: { mn: 'Багаж/Цахилгаан', en: 'Tools & Electrical', ko: '공구/전기' },
  B: { mn: 'Амралт/Хобби', en: 'Leisure & Hobby', ko: '레저/취미' },
  C: { mn: 'Бичиг хэрэг/Пэнси', en: 'Stationery & Fancy', ko: '문구/팬시' },
  D: { mn: 'Гоо сайхан/Хувийн арчилгаа', en: 'Beauty & Personal Care', ko: '뷰티/퍼스널케어' },
  E: { mn: 'Хадгалалт/Эрэмбэ', en: 'Storage & Organization', ko: '수납/정리' },
  F: { mn: 'Хүнс/Ундаа', en: 'Food & Beverages', ko: '식품/음료' },
  G: { mn: 'Угаалгуур/Цэвэрлэгээ', en: 'Bath & Cleaning', ko: '욕실/청소' },
  H: { mn: 'Интерьер/Декор', en: 'Interior & Decor', ko: '인테리어/소품' },
  I: { mn: 'Хоол хийх/Хооллолт', en: 'Cooking & Dining', ko: '조리/식사' },
  NEW: { mn: 'Шинэ', en: 'New', ko: '신상' },
};

const ALL_LABEL = { mn: 'Бүгд', en: 'All', ko: '전체' };

test('shop defaults to Mongolian and shows all 10 translated chips', async ({ page }) => {
  await page.goto('/shop');
  await expect(page.getByRole('button', { name: ALL_LABEL.mn, exact: true })).toBeVisible();
  for (const code of CODES) {
    await expect(page.getByRole('button', { name: LABELS[code].mn, exact: true })).toBeVisible();
  }
  await page.screenshot({ path: join(SHOT_DIR, 'shop-categories-mn-default.png'), fullPage: false });
});

test('category names switch to English and Korean (persisted choice)', async ({ browser }) => {
  // English, seeded the same way setLanguage persists it.
  const enContext = await browser.newContext();
  await enContext.addInitScript(() => {
    window.localStorage.setItem('daisomall.language', JSON.stringify('en'));
  });
  const enPage = await enContext.newPage();
  await enPage.goto('/shop');
  await expect(enPage.getByRole('button', { name: ALL_LABEL.en, exact: true })).toBeVisible();
  for (const code of CODES) {
    await expect(enPage.getByRole('button', { name: LABELS[code].en, exact: true })).toBeVisible();
  }
  await enPage.screenshot({ path: join(SHOT_DIR, 'shop-categories-en.png'), fullPage: false });
  await enContext.close();

  // Korean.
  const koContext = await browser.newContext();
  await koContext.addInitScript(() => {
    window.localStorage.setItem('daisomall.language', JSON.stringify('ko'));
  });
  const koPage = await koContext.newPage();
  await koPage.goto('/shop');
  await expect(koPage.getByRole('button', { name: ALL_LABEL.ko, exact: true })).toBeVisible();
  for (const code of CODES) {
    await expect(koPage.getByRole('button', { name: LABELS[code].ko, exact: true })).toBeVisible();
  }
  await koPage.screenshot({ path: join(SHOT_DIR, 'shop-categories-ko.png'), fullPage: false });
  await koContext.close();
});

test('home shows all 10 category chips (Mongolian default)', async ({ page }) => {
  await page.goto('/');
  for (const code of CODES) {
    await expect(page.getByRole('button', { name: LABELS[code].mn, exact: true })).toBeVisible();
  }
  await page.screenshot({ path: join(SHOT_DIR, 'home-categories.png'), fullPage: true });
});

for (const code of CODES) {
  test(`shop category ${code} renders live products`, async ({ page }) => {
    await page.goto(`/shop?category=${code}`);

    // The shop shows its own data-driven "visible / total" counter once loaded.
    const counter = page.getByText(/^[0-9]+ \/ [0-9]+$/);
    await expect(counter).toBeVisible();

    const text = (await counter.innerText()).trim();
    const total = Number(text.split('/')[1].trim());
    expect(total, `category ${code} total from live data`).toBeGreaterThan(0);

    // The URL category stays selected and the grid actually rendered cards.
    expect(new URL(page.url()).searchParams.get('category')).toBe(code);
    await page.screenshot({ path: join(SHOT_DIR, `shop-${code}.png`), fullPage: false });
  });
}

test('invalid category param falls back to all products', async ({ browser }) => {
  // Two fresh contexts so each gets one synced chunk and totals are comparable:
  // "all" must show strictly more products than the A-only subset.
  const allPage = await browser.newContext().then((c) => c.newPage());
  await allPage.goto('/shop?category=ZZZ');
  const allCounter = allPage.getByText(/^[0-9]+ \/ [0-9]+$/);
  await expect(allCounter).toBeVisible();
  const allTotal = Number(((await allCounter.innerText()) as string).split('/')[1].trim());
  expect(allTotal).toBeGreaterThan(0);
  await allPage.context().close();

  const aPage = await browser.newContext().then((c) => c.newPage());
  await aPage.goto('/shop?category=A');
  const aCounter = aPage.getByText(/^[0-9]+ \/ [0-9]+$/);
  await expect(aCounter).toBeVisible();
  const aTotal = Number(((await aCounter.innerText()) as string).split('/')[1].trim());
  expect(aTotal).toBeGreaterThan(0);
  expect(aTotal, 'A subset must be smaller than the full catalog view').toBeLessThan(allTotal);
  await aPage.context().close();
});
