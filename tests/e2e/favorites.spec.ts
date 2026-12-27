import { expect, test } from '@playwright/test';

// DAISO-REWRITE-08-FAVORITES: heart toggle, navbar count, favorites page
// actions. The main Playwright config only ships the 'mobile' project, so the
// desktop pass overrides the viewport in-spec (>= 1024px renders the desktop
// navbar; below it the mobile TopBar).

async function favoriteFirstProduct(page: import('@playwright/test').Page) {
  await page.goto('/shop?category=A');
  // Live catalogue; a failed load leaves no hearts to click.
  const heart = page.getByTestId(/^favorite-heart-/).first();
  await expect(heart).toBeVisible({ timeout: 90_000 });
  await heart.click();
}

async function favoritesFlow(page: import('@playwright/test').Page, navCountTestId: string) {
  await favoriteFirstProduct(page);

  // Live count badge appears in the navbar.
  await expect(page.getByTestId(navCountTestId)).toHaveText(/^(\d+|9\+|99\+)$/);

  // Favorites page lists the item with a quantity stepper and remove.
  await page.getByTestId(navCountTestId).click();
  await page.waitForURL(/favorites/);
  await expect(page.getByText(/favorites|дуртай|찜/i).first()).toBeVisible();

  // Remove empties the list and the section hides (empty state card).
  await page.getByRole('button', { name: /remove|хасах|삭제/i }).first().click();
  await expect(page.getByText(/no favorites yet|байхгүй|없습니다/i)).toBeVisible();
}

test('mobile: heart toggle, top bar count and favorites page actions', async ({ page }) => {
  await favoritesFlow(page, 'mobile-top-bar-favorites-count');
});

test.describe('desktop layout (>= 1024px)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('desktop: heart toggle, navbar count and favorites page actions', async ({ page }) => {
    await favoritesFlow(page, 'desktop-nav-favorites-count');
  });
});

test('empty favorites page hides the list and shows the empty state', async ({ page }) => {
  await page.goto('/favorites');
  await expect(page.getByText(/no favorites yet|байхгүй|없습니다/i)).toBeVisible();
});
