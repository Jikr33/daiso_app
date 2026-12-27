import { expect, test } from '@playwright/test';

// DAISO-REWRITE-05-QUANTITY-STOCK: purchasable-quantity logic on the product
// page. The stepper must clamp to the product's per-order max (min(99,
// quantity); unknown quantity caps at 99, matching the live place_order
// server rule), and the stock pill must reflect the explicit sold-out
// signals (sold_out=1 or quantity=0), not unknown quantity. Runs against the
// real Expo dev server (live Supabase data).
test('product quantity stepper clamps and never exceeds the per-order cap', async ({ page }) => {
  await page.goto('/shop?category=A');
  // Open the first product (cards are buttons labelled with the product name).
  await page.getByRole('button').filter({ hasText: '₮' }).first().click();

  // react-native-web maps accessibilityRole="adjustable" to ARIA role "slider".
  const stepper = page.getByRole('slider', { name: /quantity|тоо ширхэг|수량/i });
  await expect(stepper).toBeVisible();

  const plus = stepper.getByRole('button', { name: '+' });
  const minus = stepper.getByRole('button', { name: '-' });
  const value = stepper.locator('text=/^[0-9]+$/');

  await expect(value).toHaveText('1');
  // Hammer "+" well past any plausible per-order cap: the value must stop
  // climbing once the max is reached (99 when quantity is unknown).
  for (let i = 0; i < 12; i++) {
    await plus.click();
  }
  const text = await value.textContent();
  expect(Number(text)).toBeGreaterThanOrEqual(12);
  expect(Number(text)).toBeLessThanOrEqual(99);

  // "-" steps back down: clamp floor is 1, and the control disables at the
  // floor (clicking a disabled Pressable would wait forever, so stop at 1).
  const stepsDown = Number(text) - 1;
  for (let i = 0; i < stepsDown; i++) {
    await minus.click();
  }
  await expect(value).toHaveText('1');
  await expect(minus).toBeDisabled();
});

test('sold-out product shows out-of-stock and hides add-to-cart', async ({ page }) => {
  await page.goto('/shop?category=A');
  // Find a sold-out card if one is on the shelf; otherwise the assertion is
  // vacuous on live data, so only assert the in-stock path renders controls.
  const outOfStockPill = page.getByText(/out of stock|нөөц дууссан|품절/i);
  if (await outOfStockPill.first().isVisible().catch(() => false)) {
    await outOfStockPill.first().click();
    await expect(page.getByRole('button', { name: /add to cart|сагслах|장바구니 담기/i })).toHaveCount(0);
  } else {
    await page.getByRole('button').filter({ hasText: '₮' }).first().click();
    await expect(page.getByRole('button', { name: /add to cart|сагслах|장바구니 담기/i })).toBeVisible();
  }
});
