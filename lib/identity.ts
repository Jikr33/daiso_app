/**
 * Guest device identity (DAISO-REWRITE-01-GUEST-AUTH-ORDERS-2026-12-26).
 *
 * Single source of truth for the guest credential, ported from Cream's
 * `lib/identity.ts` guest_id model and adapted to Daiso's sync storage layer:
 *
 * - A stable per-device guest id (`gst-` + 32 hex chars) is generated once and
 *   persisted under `daisomall.guestId`.
 * - The id travels to the server as the `x-guest-id` header on guest order
 *   placement and as `p_device_id` on order refresh. It is NEVER a UUID, so
 *   it can never be confused with a real `user_id` — the server validates the
 *   format before storing or scoping by it (migration
 *   20261226140000_guest_device_orders.sql).
 * - After a confirmed claim, `rotateGuestId()` replaces the id so the same
 *   device/account cannot silently re-claim future guest orders.
 *
 * The id is a credential, not a secret: it is client-supplied and only bounds
 * which unowned orders a device can see/claim. Rotation after claim is what
 * keeps it safe. It is also not the auth session — signed-in users keep using
 * their real `user_id` for everything.
 */
import { readJson, writeJson } from '@/lib/storage';

const GUEST_ID_KEY = 'daisomall.guestId';

/** Server-side format rule (migration CHECK + trigger + RPCs). Keep in sync. */
export const GUEST_ID_PATTERN = /^gst-[0-9a-f]{32}$/;

/** Input describing the active identity used for orders scoping. */
export type IdentityInput = {
  userId: string | null;
  guestId: string | null;
};

let cachedGuestId: string | null = null;

export type RandomBytesSource = (bytes: Uint8Array) => Uint8Array;

function getExpoRandomValues(): RandomBytesSource | null {
  try {
    // Lazy require so this module still loads in node/vitest where expo's
    // native runtime globals (__DEV__) are not defined.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m = require('expo-crypto') as { getRandomValues?: RandomBytesSource };
    return typeof m?.getRandomValues === 'function' ? m.getRandomValues.bind(m) : null;
  } catch {
    return null;
  }
}

/**
 * Fills bytes with secure random values.
 * Primary: expo-crypto (works on Android/iOS/web in Expo; fixes Hermes where
 * globalThis.crypto is undefined). Fallback: globalThis.crypto (web/Node).
 * Throws a clear error if neither is available (never falls back to Math.random).
 * Exported so tests can verify the fallback chain.
 */
export function fillRandomBytes(
  bytes: Uint8Array,
  source?: RandomBytesSource,
): Uint8Array {
  if (source) return source(bytes);

  const expoGetRandomValues = getExpoRandomValues();
  if (expoGetRandomValues) {
    return expoGetRandomValues(bytes);
  }

  const webCrypto = (globalThis as unknown as { crypto?: { getRandomValues?: RandomBytesSource } }).crypto;
  if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
    return webCrypto.getRandomValues(bytes);
  }

  throw new Error('Secure random unavailable: expo-crypto.getRandomValues and globalThis.crypto.getRandomValues are both missing');
}

function randomHex(byteCount: number): string {
  const bytes = fillRandomBytes(new Uint8Array(byteCount));
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function generateGuestId(): string {
  return `gst-${randomHex(16)}`;
}

function normalizeStoredId(value: unknown): string | null {
  return typeof value === 'string' && GUEST_ID_PATTERN.test(value) ? value : null;
}

/**
 * Returns the stable guest id for this device, creating and persisting one on
 * first use. On platforms without storage (native — Daiso's storage layer
 * no-ops there) the id is cached in memory and stable for the session, the
 * same behaviour as the existing guest-details/cart storage.
 */
export function getGuestId(): string {
  if (cachedGuestId) return cachedGuestId;
  const stored = normalizeStoredId(readJson<string | null>(GUEST_ID_KEY, null));
  const id = stored ?? generateGuestId();
  if (!stored) writeJson(GUEST_ID_KEY, id);
  cachedGuestId = id;
  return id;
}

/**
 * Replaces the guest id after a confirmed claim (Cream parity: rotate on
 * claim). The old id becomes worthless for future claims; the in-memory cache
 * and storage move to the new id together.
 */
export function rotateGuestId(): string {
  const next = generateGuestId();
  writeJson(GUEST_ID_KEY, next);
  cachedGuestId = next;
  return next;
}

/**
 * Which device id an orders refresh should present:
 * - signed in  → the real user id (the server's get_my_orders keys on
 *                auth.uid() and ignores the device argument then);
 * - signed out → the guest id.
 * Mirrors Cream's `deviceIdForRpc = guestId ?? userId` choice.
 */
export function deviceIdForOrders(
  userId: string | null,
  guestId: string | null,
): string | null {
  if (userId) return userId;
  return guestId;
}
