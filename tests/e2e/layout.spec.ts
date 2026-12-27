import { expect, test, type Locator, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

// Layout proof (BUILDER-PARALLEL-IMPLEMENT-2026-12-26, Parts 2 + 3):
// Part 2: mobile fixed top title/banner under the status bar on every page,
//         safe-area inset, content scrolls below without overlap or jump.
// Part 3: desktop Cream-style responsive top navbar from 1024px with the
//         same routes, search, cart, account and language switcher.
const SHOT_DIR = 'C:/Users/sspwr/OpenBot/Shared/tmp/daiso-layout';
mkdirSync(SHOT_DIR, { recursive: true });

const MOBILE_VIEWPORT = { width: 390, height: 844 };
const DESKTOP_VIEWPORT = { width: 1366, height: 900 };
const BREAKPOINT = 1024;
const COUNT_RE = /^[0-9]+ \/ [0-9]+$/;

type Box = { x: number; y: number; width: number; height: number };

async function boxOf(page: Page, testId: string): Promise<Box> {
  const locator = page.getByTestId(testId);
  await expect(locator, `${testId} should exist exactly once`).toHaveCount(1);
  await expect(locator, `${testId} should be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `bounding box for ${testId}`).not.toBeNull();
  return box!;
}

function expectBoxesMatch(before: Box, after: Box, label: string) {
  expect(Math.abs(after.x - before.x), `${label} x moved`).toBeLessThanOrEqual(0.5);
  expect(Math.abs(after.y - before.y), `${label} y moved`).toBeLessThanOrEqual(0.5);
  expect(Math.abs(after.width - before.width), `${label} width changed`).toBeLessThanOrEqual(0.5);
  expect(Math.abs(after.height - before.height), `${label} height changed`).toBeLessThanOrEqual(0.5);
}

type ScrollInfo = {
  top: number;
  bottom: number;
  height: number;
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
};

/**
 * Visible vertical scroll container below the header. React Native Web renders
 * a ScrollView as two stacked overflow-y divs of the same size: an outer
 * responder wrapper (never scrolls) and the inner scrolling node. Prefer the
 * one that actually has overflow, then the largest area; short pages without
 * overflow still return the content wrapper.
 */
async function mainScroller(page: Page): Promise<ScrollInfo | null> {
  return page.evaluate(() => {
    const candidates = Array.from(document.querySelectorAll<HTMLElement>('div'))
      .map((el) => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const scrollable = el.scrollHeight > el.clientHeight + 8;
        return { el, style, rect, scrollable };
      })
      .filter(({ el, style, rect }) => {
        const vertical = /(auto|scroll)/.test(style.overflowY);
        return (
          vertical &&
          rect.height >= 160 &&
          rect.width >= 160 &&
          rect.bottom > 0 &&
          rect.top < window.innerHeight &&
          // Never pick the fixed header or the outer app shell.
          !el.querySelector('[data-testid="mobile-top-bar"], [data-testid="desktop-nav"]')
        );
      })
      .sort((a, b) => {
        if (a.scrollable !== b.scrollable) return a.scrollable ? -1 : 1;
        return b.rect.width * b.rect.height - a.rect.width * a.rect.height;
      });
    const best = candidates[0];
    if (!best) return null;
    return {
      top: best.rect.top,
      bottom: best.rect.bottom,
      height: best.rect.height,
      scrollTop: best.el.scrollTop,
      scrollHeight: best.el.scrollHeight,
      clientHeight: best.el.clientHeight,
    };
  });
}

async function expectNoHorizontalOverflow(page: Page, label: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollX: window.scrollX,
  }));
  expect(metrics.scrollWidth - metrics.clientWidth, `${label}: document overflows horizontally`).toBeLessThanOrEqual(1);
  expect(metrics.scrollX, `${label}: window should not scroll sideways`).toBe(0);
}

/**
 * Asserts the single fixed header for the given layout, that it sits flush at
 * the top of the viewport (under a `topInset` px status bar), and that the
 * navigator starts exactly below it.
 */
async function expectHeader(page: Page, kind: 'mobile' | 'desktop', topInset = 0) {
  const headerId = kind === 'mobile' ? 'mobile-top-bar' : 'desktop-nav';
  const otherId = kind === 'mobile' ? 'desktop-nav' : 'mobile-top-bar';
  await expect(page.getByTestId(headerId), `${headerId} should be rendered once`).toHaveCount(1);
  await expect(page.getByTestId(headerId), `${headerId} should be visible`).toBeVisible();
  await expect(page.getByTestId(otherId), `${otherId} should not be rendered at this width`).toHaveCount(0);

  const viewport = page.viewportSize()!;
  const header = await boxOf(page, headerId);
  expect(Math.abs(header.x), `${headerId} should start at the left edge`).toBeLessThanOrEqual(1);
  expect(Math.abs(header.y), `${headerId} should sit at the top of the viewport`).toBeLessThanOrEqual(1);
  expect(Math.abs(header.width - viewport.width), `${headerId} should span the viewport`).toBeLessThanOrEqual(1);

  // Row height (56 mobile / 64 desktop) + safe-area inset + 1px bottom border.
  const expectedHeight = (kind === 'mobile' ? 56 : 64) + topInset + 1;
  expect(
    Math.abs(header.height - expectedHeight),
    `${headerId} height should be row + inset + border (${expectedHeight}px), got ${header.height}`,
  ).toBeLessThanOrEqual(1.5);

  const navigator = await boxOf(page, 'app-navigator');
  expect(
    Math.abs(navigator.y - (header.y + header.height)),
    `navigator top (${navigator.y}) should equal header bottom (${header.y + header.height})`,
  ).toBeLessThanOrEqual(1.5);
  expect(navigator.y, 'navigator must not start above the header bottom').toBeGreaterThanOrEqual(header.y + header.height - 1);

  await expectNoHorizontalOverflow(page, headerId);
  const barOverflow = await page.getByTestId(headerId).evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(barOverflow, `${headerId} content should fit horizontally`).toBeLessThanOrEqual(1);

  return { header, navigator };
}

async function expectScrollerBelowHeader(page: Page, header: Box, label: string) {
  const scroller = await mainScroller(page);
  expect(scroller, `${label}: expected a vertical scroll container`).not.toBeNull();
  expect(scroller!.top, `${label}: scroll area must start below the header`).toBeGreaterThanOrEqual(header.y + header.height - 1.5);
  return scroller!;
}

async function wheelAndExpectScroll(page: Page, expectedAtLeast = 80) {
  const viewport = page.viewportSize()!;
  await page.mouse.move(Math.floor(viewport.width / 2), Math.floor(viewport.height / 2));
  await page.mouse.wheel(0, 800);
  await expect
    .poll(async () => (await mainScroller(page))?.scrollTop ?? 0, { message: 'content should scroll' })
    .toBeGreaterThan(expectedAtLeast);
}

async function openFirstProduct(page: Page) {
  await page.goto('/shop?category=A');
  await expect(page.getByText(COUNT_RE)).toBeVisible();
  await page.getByRole('button').filter({ hasText: '₮' }).first().click();
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
  await expect(page).toHaveURL(/\/product\//);
}

type RadioState = { label: string; checked: boolean };

// react-native-web does not emit aria-checked/aria-selected for
// accessibilityState.selected, so the visible active pill (white background
// from SegmentedControl.segmentSelected) is what users and tests can observe.
async function radioStates(locator: Locator): Promise<RadioState[]> {
  return locator.evaluateAll((els) =>
    els.map((el) => {
      const style = getComputedStyle(el);
      const ariaChecked =
        el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true';
      return {
        label: (el.textContent ?? '').trim(),
        checked: ariaChecked || style.backgroundColor === 'rgb(255, 255, 255)', // colors.white
      };
    }),
  );
}

async function leafTextColor(locator: Locator): Promise<string> {
  return locator.evaluate((el) => {
    const nodes = Array.from(el.querySelectorAll('*')).filter((n) => (n.textContent ?? '').trim().length > 0);
    const leaf = nodes[nodes.length - 1] ?? el;
    return getComputedStyle(leaf).color;
  });
}

// colors.neutral900 / colors.neutral500 from constants/theme.ts as computed rgb().
const ACTIVE_TEXT = 'rgb(28, 25, 23)';
const INACTIVE_TEXT = 'rgb(87, 83, 78)';

async function expectActiveNav(page: Page, activeKey: 'home' | 'shop' | 'cart' | 'account') {
  for (const key of ['home', 'shop', 'cart', 'account'] as const) {
    const color = await leafTextColor(page.getByTestId(`desktop-nav-${key}`));
    expect(color, `desktop-nav-${key} ${key === activeKey ? 'should be active' : 'should be inactive'}`).toBe(
      key === activeKey ? ACTIVE_TEXT : INACTIVE_TEXT,
    );
  }
}

// lib/i18n.tsx owns the default language and persists the choice under this
// key. Tests seed English once per fresh browser context so text assertions
// are stable, then exercise the real switcher for EN/MN/KO explicitly.
const LANGUAGE_STORAGE_KEY = 'daisomall.language';

// LANGUAGE_OPTIONS order is mn, en, ko.
const LANG_INDEX = { mn: 0, en: 1, ko: 2 } as const;

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    try {
      if (!window.localStorage.getItem(key)) {
        window.localStorage.setItem(key, JSON.stringify('en'));
      }
    } catch {
      // Storage unavailable: the app falls back to its own default language.
    }
  }, LANGUAGE_STORAGE_KEY);
});

async function selectLanguage(page: Page, scopeTestId: string, language: keyof typeof LANG_INDEX) {
  const radios = page.getByTestId(scopeTestId).getByRole('radio');
  await expect(radios).toHaveCount(3);
  await radios.nth(LANG_INDEX[language]).click();
  await expect
    .poll(async () => (await radioStates(radios))[LANG_INDEX[language]].checked, {
      message: `${language} should be selected in ${scopeTestId}`,
    })
    .toBe(true);
  const states = await radioStates(radios);
  expect(states.filter((state) => state.checked), 'exactly one language is active').toHaveLength(1);
  return states;
}

test.describe('mobile layout (below 1024px)', () => {
  test.use({ viewport: MOBILE_VIEWPORT });

  test('fixed header stays pinned while home and shop scroll underneath it', async ({ page }) => {
    // Home
    await page.goto('/');
    await expect(page.getByText('Featured picks').first()).toBeVisible();
    const homeBefore = await expectHeader(page, 'mobile');
    await expect(page.getByTestId('mobile-top-bar-brand')).toBeVisible();
    await expect(page.getByTestId('mobile-top-bar-search')).toBeVisible();
    await expect(page.getByTestId('mobile-top-bar-language').getByRole('radio')).toHaveCount(3);

    const homeScrollerBefore = await expectScrollerBelowHeader(page, homeBefore.header, 'home');
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-home.png') });
    await wheelAndExpectScroll(page, 120);
    const homeScrollerAfter = await expectScrollerBelowHeader(page, homeBefore.header, 'home (scrolled)');
    expect(homeScrollerAfter.scrollTop).toBeGreaterThan(homeScrollerBefore.scrollTop + 80);
    expect(homeScrollerAfter.top).toBeCloseTo(homeScrollerBefore.top, 0);
    const homeAfter = await expectHeader(page, 'mobile');
    expectBoxesMatch(homeBefore.header, homeAfter.header, 'home header after scroll');
    expectBoxesMatch(homeBefore.navigator, homeAfter.navigator, 'home navigator after scroll');
    expect(await page.evaluate(() => window.scrollY), 'window itself should not scroll').toBe(0);
    await expect(page.getByTestId('mobile-top-bar-search')).toBeVisible();

    // Shop
    await page.goto('/shop?category=A');
    await expect(page.getByText(COUNT_RE)).toBeVisible();
    const shopBefore = await expectHeader(page, 'mobile');
    const shopScrollerBefore = await expectScrollerBelowHeader(page, shopBefore.header, 'shop');
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-shop.png') });
    await wheelAndExpectScroll(page, 150);
    const shopScrollerAfter = await expectScrollerBelowHeader(page, shopBefore.header, 'shop (scrolled)');
    expect(shopScrollerAfter.scrollTop).toBeGreaterThan(shopScrollerBefore.scrollTop + 100);
    const shopAfter = await expectHeader(page, 'mobile');
    expectBoxesMatch(shopBefore.header, shopAfter.header, 'shop header after scroll');
    expectBoxesMatch(shopBefore.navigator, shopAfter.navigator, 'shop navigator after scroll');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-shop-scrolled.png') });
  });

  test('one fixed header is present on every route, including pages that never had TopBar', async ({ page }) => {
    const routes: { path: string; hasTabs: boolean }[] = [
      { path: '/', hasTabs: true },
      { path: '/shop', hasTabs: true },
      { path: '/cart', hasTabs: true },
      { path: '/account', hasTabs: true },
      { path: '/favorites', hasTabs: false },
      { path: '/track', hasTabs: false },
      { path: '/support', hasTabs: false },
      { path: '/login', hasTabs: false },
      { path: '/legal/terms', hasTabs: false },
      { path: '/admin', hasTabs: false },
      { path: '/this-route-does-not-exist', hasTabs: false },
    ];
    for (const route of routes) {
      await page.goto(route.path);
      const { header } = await expectHeader(page, 'mobile');
      await expect(page.getByTestId('mobile-top-bar-brand')).toBeVisible();
      await expect(page.getByTestId('mobile-top-bar-search')).toBeVisible();
      await expect(page.getByTestId('mobile-top-bar-language').getByRole('radio')).toHaveCount(3);
      await expect(
        page.getByRole('tab'),
        `${route.path}: mobile bottom tabs ${route.hasTabs ? 'stay available' : 'belong to tab routes only'}`,
      ).toHaveCount(route.hasTabs ? 4 : 0);
      expect(header.height).toBeGreaterThan(50);
    }
  });

  test('product, cart and checkout flow keeps the header fixed above content', async ({ page }) => {
    // Product detail: previously had no TopBar of its own.
    await openFirstProduct(page);
    const product = await expectHeader(page, 'mobile');
    await expectScrollerBelowHeader(page, product.header, 'product');
    await expect(page.getByTestId('mobile-top-bar-brand')).toBeVisible();
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-product.png') });

    // Add to cart (local device cart only, no order is placed).
    await page.getByRole('button', { name: 'Add to cart' }).click();
    await expect(page.getByRole('button', { name: 'View cart' })).toBeVisible();
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-product-added.png') });

    // Cart
    await page.goto('/cart');
    await expect(page.getByText('Your cart', { exact: true })).toBeVisible();
    const cart = await expectHeader(page, 'mobile');
    await expectScrollerBelowHeader(page, cart.header, 'cart');
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-cart.png') });

    // Checkout: previously had no TopBar of its own.
    await page.goto('/checkout');
    await expect(page.getByText('Checkout', { exact: true }).first()).toBeVisible();
    const checkout = await expectHeader(page, 'mobile');
    const checkoutScroller = await expectScrollerBelowHeader(page, checkout.header, 'checkout');
    expectBoxesMatch(cart.header, checkout.header, 'header height across pages');
    expect(checkoutScroller.scrollTop).toBe(0);
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-checkout.png') });
  });

  test('in-shop search keeps header and language switcher fixed', async ({ page }) => {
    // DAISO-REWRITE-09: the standalone /search page is gone; search lives in
    // the shop page. The fixed-header + language-switcher geometry still holds
    // on that search surface.
    await page.goto('/shop');
    const searchInput = page.getByTestId('shop-search-input');
    await expect(searchInput).toBeVisible();
    await searchInput.fill('zzz-no-such-product-zzz');
    await expect(page.getByText(/search results|хайлтын үр дүн|검색 결과/i)).toBeVisible({ timeout: 30_000 });
    const { header } = await expectHeader(page, 'mobile');
    await expectScrollerBelowHeader(page, header, 'in-shop search');
    // RNW maps the search input to ARIA role "search" (searchbox), not "textbox".
    await expect(searchInput).toBeVisible();
    await expect(searchInput).toHaveValue('zzz-no-such-product-zzz');
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-search.png') });

    // Switching language changes the control state but not the bar geometry.
    await selectLanguage(page, 'mobile-top-bar-language', 'mn');
    const afterMn = await expectHeader(page, 'mobile');
    expectBoxesMatch(header, afterMn.header, 'mobile header after MN');
    await selectLanguage(page, 'mobile-top-bar-language', 'ko');
    const afterKo = await expectHeader(page, 'mobile');
    expectBoxesMatch(header, afterKo.header, 'mobile header after KO');
    await selectLanguage(page, 'mobile-top-bar-language', 'en');
    const afterEn = await expectHeader(page, 'mobile');
    expectBoxesMatch(header, afterEn.header, 'mobile header after EN');
  });

  test('safe-area inset (notch) pads the fixed header and content still scrolls below', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP safe-area emulation is Chromium-only');
    const client = await context.newCDPSession(page);
    const setInsetTop = (top: number) =>
      client.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, left: 0, bottom: 34, right: 0 } });

    await setInsetTop(47);
    await page.goto('/shop?category=A');
    await expect(page.getByText(COUNT_RE)).toBeVisible();

    const before = await expectHeader(page, 'mobile', 47);
    expect(
      await page.getByTestId('mobile-top-bar').evaluate((el) => getComputedStyle(el).paddingTop),
      'header pads itself by the emulated top safe-area inset',
    ).toBe('47px');
    const scrollerBefore = await expectScrollerBelowHeader(page, before.header, 'shop with notch');
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-safe-area-shop.png') });

    await wheelAndExpectScroll(page, 150);
    const scrollerAfter = await expectScrollerBelowHeader(page, before.header, 'shop with notch (scrolled)');
    expect(scrollerAfter.scrollTop).toBeGreaterThan(scrollerBefore.scrollTop + 100);
    const after = await expectHeader(page, 'mobile', 47);
    expectBoxesMatch(before.header, after.header, 'notched header after scroll');
    expectBoxesMatch(before.navigator, after.navigator, 'notched navigator after scroll');

    // A different inset re-pads the bar and pushes content down instead of overlapping it.
    await setInsetTop(20);
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await expect
      .poll(async () => Math.round((await boxOf(page, 'mobile-top-bar')).height), {
        message: 'header height should follow the new safe-area inset',
      })
      .toBe(56 + 20 + 1);
    const smaller = await expectHeader(page, 'mobile', 20);
    expect(smaller.header.y + smaller.header.height).toBeLessThan(before.header.y + before.header.height);
    expect(smaller.navigator.y).toBeCloseTo(smaller.header.y + smaller.header.height, 0);
    await expectScrollerBelowHeader(page, smaller.header, 'shop with 20px inset');
  });
});

test.describe('desktop layout (>= 1024px)', () => {
  test.use({ viewport: DESKTOP_VIEWPORT });

  test('Cream-style navbar carries routes, search, cart, account and language', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Featured picks').first()).toBeVisible();
    const home = await expectHeader(page, 'desktop');
    await expect(page.getByRole('tab'), 'bottom tab bar is hidden on desktop').toHaveCount(0);
    await expect(page.getByTestId('desktop-nav-brand')).toBeVisible();
    await expect(page.getByTestId('desktop-nav-home')).toContainText('Home');
    await expect(page.getByTestId('desktop-nav-shop')).toContainText('Shop');
    await expect(page.getByTestId('desktop-nav-search')).toBeVisible();
    await expect(page.getByTestId('desktop-nav-cart')).toContainText('Cart');
    await expect(page.getByTestId('desktop-nav-account')).toContainText('My Page');
    await expect(page.getByTestId('desktop-nav-language').getByRole('radio')).toHaveCount(3);
    const initialLanguages = await radioStates(page.getByTestId('desktop-nav-language').getByRole('radio'));
    expect(initialLanguages[LANG_INDEX.en].checked, 'seeded English is selected').toBe(true);
    expect(initialLanguages.filter((state) => state.checked)).toHaveLength(1);
    await expectActiveNav(page, 'home');
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-home.png') });

    // 1280px wide (>= 1200) keeps the full Cream-style bar.
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect.poll(async () => (await page.getByTestId('desktop-nav').boundingBox())?.width ?? 0).toBe(1280);
    await expectHeader(page, 'desktop');
    await expect(page.getByTestId('desktop-nav-brand')).toContainText('MONGOLIA');
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-home-1280.png') });
    await page.setViewportSize(DESKTOP_VIEWPORT);
    await expect.poll(async () => (await page.getByTestId('desktop-nav').boundingBox())?.width ?? 0).toBe(DESKTOP_VIEWPORT.width);

    // Shop
    await page.getByTestId('desktop-nav-shop').click();
    await expect(page).toHaveURL(/\/shop/);
    await expect(page.getByText(COUNT_RE)).toBeVisible();
    const shop = await expectHeader(page, 'desktop');
    await expectScrollerBelowHeader(page, shop.header, 'desktop shop');
    await expectActiveNav(page, 'shop');
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-shop.png') });

    // Search: DAISO-REWRITE-09 — the navbar input submits to the shop page
    // with ?q= (no standalone /search route), and the header stays fixed.
    const navSearch = page.getByTestId('desktop-nav-search');
    await navSearch.fill('zzz-no-such-product-zzz');
    await navSearch.press('Enter');
    await expect(page).toHaveURL(/\/shop\?q=zzz-no-such-product-zzz/);
    await expectHeader(page, 'desktop');
    await expect(page.getByTestId('shop-search-input')).toHaveValue('zzz-no-such-product-zzz');
    // Both search inputs render with ARIA role "search" (searchbox) on RNW.
    await expect(navSearch).toBeVisible();
    await expect(navSearch).toHaveValue('zzz-no-such-product-zzz');
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-search.png') });

    // Cart
    await page.getByTestId('desktop-nav-cart').click();
    await expect(page).toHaveURL(/\/cart/);
    await expect(page.getByText('Your cart', { exact: true })).toBeVisible();
    const cart = await expectHeader(page, 'desktop');
    expectBoxesMatch(home.header, cart.header, 'desktop header across pages');
    await expectActiveNav(page, 'cart');
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-cart.png') });

    // Account (profile)
    await page.getByTestId('desktop-nav-account').click();
    await expect(page).toHaveURL(/\/account/);
    await expect(page.getByText('My Page', { exact: true }).first()).toBeVisible();
    await expectHeader(page, 'desktop');
    await expectActiveNav(page, 'account');

    // Language switcher: three options, state changes, header never jumps or overflows.
    const before = await boxOf(page, 'desktop-nav');
    await selectLanguage(page, 'desktop-nav-language', 'mn');
    await expect(page.getByTestId('desktop-nav-home')).toContainText('Нүүр');
    const afterMn = await expectHeader(page, 'desktop');
    expectBoxesMatch(before, afterMn.header, 'desktop header after MN');
    await selectLanguage(page, 'desktop-nav-language', 'ko');
    const statesKo = await radioStates(page.getByTestId('desktop-nav-language').getByRole('radio'));
    expect(statesKo[LANG_INDEX.ko].checked).toBe(true);
    await expect(page.getByTestId('desktop-nav-home')).not.toContainText('Нүүр');
    await expect(page.getByTestId('desktop-nav-home')).not.toContainText(/^Home$/);
    const afterKo = await expectHeader(page, 'desktop');
    expectBoxesMatch(before, afterKo.header, 'desktop header after KO');
    await selectLanguage(page, 'desktop-nav-language', 'en');
    await expect(page.getByTestId('desktop-nav-home')).toContainText('Home');
    const afterEn = await expectHeader(page, 'desktop');
    expectBoxesMatch(before, afterEn.header, 'desktop header after EN');

    // Brand returns home.
    await page.getByTestId('desktop-nav-brand').click();
    await expect(page).toHaveURL(/\/$/);
    await expectHeader(page, 'desktop');
  });

  test('cart badge updates and product, checkout, cart pages keep the desktop navbar', async ({ page }) => {
    await openFirstProduct(page);
    const product = await expectHeader(page, 'desktop');
    await expectScrollerBelowHeader(page, product.header, 'desktop product');
    await expect(page.getByTestId('desktop-nav-cart-count')).toHaveCount(0);
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-product.png') });

    await page.getByRole('button', { name: 'Add to cart' }).click();
    await expect(page.getByRole('button', { name: 'View cart' })).toBeVisible();
    await expect(page.getByTestId('desktop-nav-cart-count')).toHaveText('1');
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-product-added.png') });

    await page.goto('/checkout');
    await expect(page.getByText('Checkout', { exact: true }).first()).toBeVisible();
    const checkout = await expectHeader(page, 'desktop');
    await expectScrollerBelowHeader(page, checkout.header, 'desktop checkout');
    await expect(page.getByTestId('desktop-nav-cart-count')).toHaveText('1');
    expectBoxesMatch(product.header, checkout.header, 'desktop header on checkout');
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-checkout.png') });

    await page.goto('/cart');
    await expect(page.getByText('Your cart', { exact: true })).toBeVisible();
    await expectHeader(page, 'desktop');
    await expect(page.getByTestId('desktop-nav-cart-count')).toHaveText('1');
    await expect(page.getByTestId('desktop-nav-cart')).toContainText('Cart');
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-cart-with-item.png') });
  });

  test('breakpoint switches cleanly at 1024px and language labels fit at 1024px', async ({ page }) => {
    await page.setViewportSize({ width: BREAKPOINT - 1, height: 800 });
    await page.goto('/shop?category=A');
    await expect(page.getByText(COUNT_RE)).toBeVisible();

    // 1023px: still the mobile header with bottom tabs.
    const below = await expectHeader(page, 'mobile');
    await expect(page.getByRole('tab')).toHaveCount(4);
    await expectScrollerBelowHeader(page, below.header, 'shop at 1023px');

    // 1024px: desktop navbar replaces the mobile header and bottom tabs disappear.
    await page.setViewportSize({ width: BREAKPOINT, height: 800 });
    await expect(page.getByTestId('desktop-nav')).toBeVisible();
    const atBreakpoint = await expectHeader(page, 'desktop');
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expectScrollerBelowHeader(page, atBreakpoint.header, 'shop at 1024px');
    // Wordmark is hidden below 1100px to keep the 1024px bar comfortable; logo stays.
    await expect(page.getByTestId('desktop-nav-brand')).not.toContainText('MONGOLIA');
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-shop-1024.png') });

    // Long MN / KO labels still fit inside the 1024px bar without overflow.
    await selectLanguage(page, 'desktop-nav-language', 'mn');
    const mn = await expectHeader(page, 'desktop');
    expectBoxesMatch(atBreakpoint.header, mn.header, '1024px header after MN');
    const langBoxMn = await boxOf(page, 'desktop-nav-language');
    expect(langBoxMn.x + langBoxMn.width).toBeLessThanOrEqual(BREAKPOINT - 8);
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-shop-1024-mn.png') });

    await selectLanguage(page, 'desktop-nav-language', 'ko');
    const ko = await expectHeader(page, 'desktop');
    expectBoxesMatch(atBreakpoint.header, ko.header, '1024px header after KO');
    const langBoxKo = await boxOf(page, 'desktop-nav-language');
    expect(langBoxKo.x + langBoxKo.width).toBeLessThanOrEqual(BREAKPOINT - 8);
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-shop-1024-ko.png') });
    await selectLanguage(page, 'desktop-nav-language', 'en');

    // Back below the breakpoint: mobile header and tabs return without leftovers.
    await page.setViewportSize({ width: BREAKPOINT - 1, height: 800 });
    await expect(page.getByTestId('mobile-top-bar')).toBeVisible();
    const back = await expectHeader(page, 'mobile');
    expectBoxesMatch(below.header, back.header, 'header restored at 1023px');
    await expect(page.getByRole('tab')).toHaveCount(4);
    await expectScrollerBelowHeader(page, back.header, 'shop back at 1023px');
  });
});
