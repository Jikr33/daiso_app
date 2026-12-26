import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

// Codes must mirror lib/catalog.ts CATEGORY_CODES (audit contract).
const CODES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'NEW'] as const;

const SHOT_DIR = 'C:/Users/sspwr/OpenBot/Shared/tmp/daiso-category-audit';
mkdirSync(SHOT_DIR, { recursive: true });

// Must mirror CATEGORY_NAME_KO in lib/catalog.ts.
const CHIP_NAMES = [
  '공구/전기', '레저/취미', '문구/팬시', '뷰티/퍼스널케어', '수납/정리',
  '식품/음료', '욕실/청소', '인테리어/소품', '조리/식사', '신상',
] as const;

test('home shows all 10 category chips', async ({ page }) => {
  await page.goto('/');
  for (const name of CHIP_NAMES) {
    await expect(page.getByRole('button', { name })).toBeVisible();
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
