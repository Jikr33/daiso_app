/**
 * Product share payload + fallback choice (DAISO-REWRITE-06-SHARE-PRODUCT).
 *
 * Pure functions so URL canonicalization, payload building and the
 * native/web/clipboard fallback decision are unit-testable without React
 * Native or a browser.
 *
 * Canonical URL rule: base + '/' + encodeURIComponent(productId). The base is
 * stripped of trailing slashes and any query/fragment, so the shared URL never
 * carries tracking params or session data. Daiso has no storefront domain yet
 * (Cream hardcodes cream-kicks.vip): web uses the current origin, native uses
 * the daisomall:// app scheme. Noted as a deliberate Cream divergence.
 */

export type ShareStrategy = 'native-share' | 'web-share-api' | 'clipboard';

export type ProductSharePayload = {
  url: string;
  title: string;
  message: string;
  imageUrl: string | null;
};

/** Strip query string and fragment; keep scheme + host + path only. */
export function canonicalizeShareUrl(url: string): string {
  const trimmed = url.trim();
  const hashIndex = trimmed.indexOf('#');
  const queryIndex = trimmed.indexOf('?');
  const cutCandidates = [hashIndex, queryIndex].filter((index) => index >= 0);
  const cut = cutCandidates.length > 0 ? Math.min(...cutCandidates) : trimmed.length;
  return trimmed.slice(0, cut);
}

/**
 * Canonical product share URL: clean base + encoded product id. The base never
 * contributes query/fragment data, so no tracking params or session data can
 * leak into the shared link.
 */
export function buildProductShareUrl(baseUrl: string, productId: string): string {
  const cleanBase = canonicalizeShareUrl(baseUrl).replace(/\/+$/, '');
  const id = productId.trim();
  if (!id) return cleanBase;
  return `${cleanBase}/${encodeURIComponent(id)}`;
}

/**
 * Fallback choice: native share sheet on native platforms; on web the Web
 * Share API when the browser implements it, else clipboard copy.
 */
export function chooseShareStrategy(
  platform: 'native' | 'web',
  hasWebShareApi: boolean,
): ShareStrategy {
  if (platform === 'native') return 'native-share';
  return hasWebShareApi ? 'web-share-api' : 'clipboard';
}

/** Shared payload: canonical URL + product title + price (+ image when known). */
export function buildProductSharePayload(input: {
  productId: string;
  name: string;
  priceMnt: number;
  imageUrl?: string | null;
  baseUrl: string;
}): ProductSharePayload {
  const url = buildProductShareUrl(input.baseUrl, input.productId);
  const title = input.name.trim();
  const image = (input.imageUrl ?? '').trim();
  const messageLines = [
    title.length > 0 ? title : 'Daiso Mall Mongolia',
    `₮${input.priceMnt}`,
    url,
  ];
  if (image.length > 0) messageLines.push(image);
  return { url, title, message: messageLines.join('\n'), imageUrl: image.length > 0 ? image : null };
}
