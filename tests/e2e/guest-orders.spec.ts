/**
 * Guest orders smoke spec (DAISO-REWRITE-01-GUEST-AUTH-ORDERS-2026-12-26).
 *
 * Runs against the local Expo dev server (no production writes). Verifies the
 * guest orders screen: empty state for a guest, and that manual refresh does
 * not crash. The Supabase calls hit the local dev environment; no order data
 * is created or modified.
 *
 * The app defaults to Mongolian, so assertions use the rendered MN text.
 */
import { test, expect } from '@playwright/test';

test('guest my-orders screen shows empty state and refreshes', async ({ page }) => {
  await page.goto('/my-orders');

  // A guest with no orders should see the empty state (Mongolian is the app default).
  const emptyText = 'Одоогоор захиалга алга. Таны захиалгууд энд харагдана.';
  await expect(page.getByText(emptyText)).toBeVisible();

  // Manual refresh should not crash and should keep the screen stable.
  await page.getByRole('button', { name: 'Шинэчлэх' }).click();
  await expect(page.getByText(emptyText)).toBeVisible();
});
