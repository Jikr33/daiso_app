import { describe, expect, it } from 'vitest';
import {
  buildProductSharePayload,
  buildProductShareUrl,
  canonicalizeShareUrl,
  chooseShareStrategy,
} from '@/lib/share';

describe('canonicalizeShareUrl (DAISO-REWRITE-06)', () => {
  it('strips query strings, tracking params and fragments', () => {
    expect(canonicalizeShareUrl('https://x.mn/product/A1?utm_source=ig&ref=x')).toBe(
      'https://x.mn/product/A1',
    );
    expect(canonicalizeShareUrl('https://x.mn/product/A1#size-5')).toBe('https://x.mn/product/A1');
    expect(canonicalizeShareUrl('https://x.mn/product/A1?sid=abc#top')).toBe(
      'https://x.mn/product/A1',
    );
  });

  it('keeps clean URLs untouched and trims whitespace', () => {
    expect(canonicalizeShareUrl('https://x.mn/product/A1')).toBe('https://x.mn/product/A1');
    expect(canonicalizeShareUrl('  https://x.mn/product/A1  ')).toBe('https://x.mn/product/A1');
  });
});

describe('buildProductShareUrl', () => {
  it('appends the encoded product id to a clean base', () => {
    expect(buildProductShareUrl('https://x.mn/product', 'ABC-123')).toBe('https://x.mn/product/ABC-123');
    expect(buildProductShareUrl('https://x.mn/product/', 'ABC-123')).toBe('https://x.mn/product/ABC-123');
    expect(buildProductShareUrl('https://x.mn/?old=1/product', 'id with space')).toBe(
      'https://x.mn/id%20with%20space',
    );
  });

  it('falls back to the bare base for an empty id', () => {
    expect(buildProductShareUrl('https://x.mn/product', '  ')).toBe('https://x.mn/product');
  });

  it('works with the native app scheme base', () => {
    expect(buildProductShareUrl('daisomall://product', 'A1')).toBe('daisomall://product/A1');
  });
});

describe('chooseShareStrategy', () => {
  it('prefers the native share sheet on native platforms', () => {
    expect(chooseShareStrategy('native', false)).toBe('native-share');
    expect(chooseShareStrategy('native', true)).toBe('native-share');
  });

  it('uses the Web Share API when present, else the clipboard fallback', () => {
    expect(chooseShareStrategy('web', true)).toBe('web-share-api');
    expect(chooseShareStrategy('web', false)).toBe('clipboard');
  });
});

describe('buildProductSharePayload', () => {
  it('includes canonical url, title, price and image in the message', () => {
    const payload = buildProductSharePayload({
      productId: 'A1',
      name: ' Storage Box ',
      priceMnt: 2500,
      imageUrl: 'https://img.example/a1.jpg',
      baseUrl: 'https://x.mn/product',
    });
    expect(payload.url).toBe('https://x.mn/product/A1');
    expect(payload.title).toBe('Storage Box');
    expect(payload.message).toBe(
      'Storage Box\n₮2500\nhttps://x.mn/product/A1\nhttps://img.example/a1.jpg',
    );
    expect(payload.imageUrl).toBe('https://img.example/a1.jpg');
  });

  it('omits the image line when there is no image', () => {
    const payload = buildProductSharePayload({
      productId: 'A1',
      name: 'Box',
      priceMnt: 1000,
      imageUrl: null,
      baseUrl: 'https://x.mn/product',
    });
    expect(payload.message).toBe('Box\n₮1000\nhttps://x.mn/product/A1');
    expect(payload.imageUrl).toBeNull();
  });

  it('never lets the base carry query/session data into the shared url', () => {
    const payload = buildProductSharePayload({
      productId: 'A1',
      name: 'Box',
      priceMnt: 1000,
      baseUrl: 'https://x.mn/product?session=leak',
    });
    expect(payload.url).toBe('https://x.mn/product/A1');
  });
});
