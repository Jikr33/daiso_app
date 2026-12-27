import { describe, expect, it, vi } from 'vitest';
import {
  GUEST_ID_PATTERN,
  generateGuestId,
  rotateGuestId,
  deviceIdForOrders,
  fillRandomBytes,
} from '@/lib/identity';

describe('generateGuestId', () => {
  it('produces a gst- prefixed 32-hex guest id matching the server format', () => {
    const id = generateGuestId();
    expect(GUEST_ID_PATTERN.test(id)).toBe(true);
    expect(id.startsWith('gst-')).toBe(true);
    expect(id.length).toBe(4 + 32);
  });

  it('produces unique ids across calls', () => {
    const a = generateGuestId();
    const b = generateGuestId();
    expect(a).not.toBe(b);
  });
});

describe('rotateGuestId', () => {
  it('returns a new valid id different from the previous one', () => {
    const before = rotateGuestId();
    const after = rotateGuestId();
    expect(GUEST_ID_PATTERN.test(after)).toBe(true);
    expect(after).not.toBe(before);
  });
});

describe('deviceIdForOrders', () => {
  it('prefers the signed-in user id', () => {
    expect(deviceIdForOrders('user-123', 'gst-' + '0'.repeat(32))).toBe('user-123');
  });

  it('falls back to the guest id when signed out', () => {
    const guest = 'gst-' + 'a'.repeat(32);
    expect(deviceIdForOrders(null, guest)).toBe(guest);
    expect(deviceIdForOrders('', guest)).toBe(guest);
  });

  it('returns null when neither is available', () => {
    expect(deviceIdForOrders(null, null)).toBeNull();
  });
});
describe('fillRandomBytes (Android crash regression / fallback chain)', () => {
  it('uses an injected source when provided', () => {
    const bytes = new Uint8Array(4);
    const source = (b: Uint8Array) => {
      b.set([1, 2, 3, 4]);
      return b;
    };
    expect(Array.from(fillRandomBytes(bytes, source))).toEqual([1, 2, 3, 4]);
  });

  it('fills bytes from available secure random (expo-crypto primary, globalThis.crypto fallback)', () => {
    const bytes = new Uint8Array(16);
    const out = fillRandomBytes(bytes);
    expect(out).toBe(bytes);
    // Not all zeros (astronomically unlikely for secure random).
    expect(Array.from(out).some((b) => b !== 0)).toBe(true);
  });

  it('falls back to globalThis.crypto when expo-crypto is unavailable', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    const fakeCrypto = {
      getRandomValues: (b: Uint8Array) => {
        b.fill(0xab);
        return b;
      },
    };
    Object.defineProperty(globalThis, 'crypto', { value: fakeCrypto, configurable: true, writable: true });
    try {
      // expo-crypto require() fails in vitest (no RN __DEV__), so fallback is used.
      const out = fillRandomBytes(new Uint8Array(4));
      expect(Array.from(out)).toEqual([0xab, 0xab, 0xab, 0xab]);
    } finally {
      if (original) Object.defineProperty(globalThis, 'crypto', original);
      else delete (globalThis as unknown as { crypto?: unknown }).crypto;
    }
  });

  it('throws a clear error when no secure random source exists', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true, writable: true });
    try {
      expect(() => fillRandomBytes(new Uint8Array(4))).toThrow(/Secure random unavailable/);
    } finally {
      if (original) Object.defineProperty(globalThis, 'crypto', original);
      else delete (globalThis as unknown as { crypto?: unknown }).crypto;
    }
  });
});
