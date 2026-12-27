import { expect, test } from '@playwright/test';

// DAISO-REWRITE-09-SEARCH-IN-SHOP: search happens inside the shop page; the
// old /search route is gone. Desktop drives it from the navbar input (?q=),
// mobile from the in-shop field. Filters and sort stay usable with results.

test('home search box navigates to shop, never to a search page', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('search').first();
  await expect(box).toBeVisible({ timeout: 90_000 });
  await box.click();
  await expect(page).toHaveURL(/\/shop/);
  await expect(page).not.toHaveURL(/\/search/);
});

test('mobile: in-shop search filters live and keeps filters visible', async ({ page }) => {
  await page.goto('/shop');
  const input = page.getByTestId('shop-search-input');
  await expect(input).toBeVisible({ timeout: 90_000 });
  await input.fill('zzz-no-such-product-zzz');
  // Debounced, then the results section with the no-results hint.
  await expect(page.getByText(/search results|хайлтын үр дүн|검색 결과/i)).toBeVisible({
    timeout: 30_000,
  });
  // Actual i18n strings: lib/i18n.tsx search_no_results (EN/MN/KO).
  await expect(
    page.getByText(/no products matched|тохирох бүтээгдэхүүн олдсонгүй|검색 결과가 없습니다/i).first(),
  ).toBeVisible();
  // Filters/sort chips remain usable above the results: the four sort chips
  // are labelled with the sort_* strings (Featured/Newest/Price: … in EN).
  await expect(
    page.getByRole('button', { name: /featured|newest|price:|онцлох|шинэ нь эхэлж|үнэ:|추천순|최신순|가격:/i }).first(),
  ).toBeVisible();
});

test.describe('desktop layout (>= 1024px)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('desktop: navbar input submits ?q= and the shop mirrors it', async ({ page }) => {
    await page.goto('/');
    const navInput = page.getByTestId('desktop-nav-search');
    await expect(navInput).toBeVisible({ timeout: 90_000 });
    await navInput.fill('zzz-no-such-product-zzz');
    await navInput.press('Enter');
    await expect(page).toHaveURL(/\/shop\?q=zzz-no-such-product-zzz/);
    // The in-shop field mirrors the navbar query; results section shows.
    await expect(page.getByTestId('shop-search-input')).toHaveValue(/zzz-no-such-product/);
    await expect(
      page.getByText(/no products matched|тохирох бүтээгдэхүүн олдсонгүй|검색 결과가 없습니다/i).first(),
    ).toBeVisible();
  });
});
