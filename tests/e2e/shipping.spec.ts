import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

// DAISO-EXPRESS-PAY-TEXT-2026-12-26: checkout must show the Cream shipping
// methods, "Pay at arrival" instead of any "0 ₮" delivery fee, and all three
// freight methods must be selectable.
const SHOT_DIR = 'C:/Users/sspwr/OpenBot/Shared/tmp/daiso-shipping-pay-arrival';
mkdirSync(SHOT_DIR, { recursive: true });

test('checkout shows pay at arrival, never a 0₮ fee, with express land orderable', async ({ page }) => {
  // The app default is now Mongolian; this flow asserts the English strings,
  // so seed the persisted language the same way setLanguage('en') does.
  await page.addInitScript(() => {
    window.localStorage.setItem('daisomall.language', JSON.stringify('en'));
  });
  await page.goto('/shop?category=A');
  const counter = page.getByText(/^[0-9]+ \/ [0-9]+$/);
  await expect(counter).toBeVisible();

  // Open the first product (cards are buttons labelled with the product name).
  await page.getByRole('button').filter({ hasText: '₮' }).first().click();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('button', { name: 'View cart' })).toBeVisible();

  await page.goto('/checkout');
  await page.getByRole('radio', { name: 'Delivery' }).click();

  // All three Cream freight methods render (express included).
  await expect(page.getByText('Air freight', { exact: true })).toBeVisible();
  await expect(page.getByText('Regular land freight', { exact: true })).toBeVisible();
  await expect(page.getByText('Land express freight', { exact: true })).toBeVisible();

  // Select express land freight as the chosen method.
  await page.getByRole('radio', { name: /Land express freight/ }).click();

  // Pay at arrival everywhere a fee would show; no 0₮ anywhere on the page.
  // Wait for the rates fetch to replace "Fee to be confirmed" on the cards.
  await expect(page.getByRole('radio', { name: /Air freight/ })).toContainText('Pay at arrival');
  const bodyText = await page.locator('body').innerText();
  expect((bodyText.match(/Pay at arrival/g) ?? []).length).toBeGreaterThanOrEqual(4);
  expect(bodyText).not.toMatch(/0\s*₮/);
  expect(bodyText).toContain('Price calculated at arrival');

  await page.screenshot({ path: join(SHOT_DIR, 'checkout-pay-at-arrival.png'), fullPage: true });
});
