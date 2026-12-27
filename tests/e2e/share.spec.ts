import { expect, test } from '@playwright/test';

// DAISO-REWRITE-06-SHARE-PRODUCT: web share flow. Headless Chromium has no Web
// Share API, so the button must fall back to the clipboard copy and show the
// inline "Link copied" feedback (Alert.alert is a no-op on react-native-web).
test('product share button falls back to clipboard with visible copy feedback', async ({ page }) => {
  await page.goto('/shop?category=A');
  await page.getByRole('button').filter({ hasText: '₮' }).first().click();

  // Actual i18n strings: lib/i18n.tsx share (EN/MN/KO) — MN is "Хуваалцах".
  const shareButton = page.getByRole('button', { name: /share|хуваалцах|공유하기/i });
  await expect(shareButton).toBeVisible();
  await shareButton.click();

  await expect(page.getByText(/link copied|линк хуулагдлаа|링크가 복사/i)).toBeVisible();
});
