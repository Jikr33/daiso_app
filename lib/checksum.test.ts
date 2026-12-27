import { describe, expect, it } from 'vitest';
import { computeBonumChecksum, verifyBonumChecksum } from '@/supabase/functions/_shared/bonum';

// Known test vectors based on HMAC-SHA256 algorithm
const TEST_KEY = "test-key-12345";

// When body is empty string
const emptyBodyChecksum = computeBonumChecksum("", TEST_KEY);
// When body has content
const contentBodyChecksum = computeBonumChecksum("test payload", TEST_KEY);

// Test verifyBonumChecksum with matching checksum
const testHeader = computeBonumChecksum("test payload", TEST_KEY);
const verifyResult = verifyBonumChecksum("test payload", testHeader, TEST_KEY);

// Test verify with non-matching checksum - should throw
const verifyMismatchHeader = "deadbeef";

describe("computeBonumChecksum", () => {
  it("computes checksum for empty body", () => {
    const result = computeBonumChecksum("", TEST_KEY);
    expect(typeof result).toBe("string");
    expect(result.length).toBe(64); // SHA-256 hex string is 64 characters
  });

  it("computes checksum for non-empty body", () => {
    const result = computeBonumChecksum("test payload", TEST_KEY);
    expect(typeof result).toBe("string");
    expect(result.length).toBe(64);
  });

  it("produces deterministic output for same inputs", () => {
    const input = "dedup test";
    const first = computeBonumChecksum(input, TEST_KEY);
    const second = computeBonumChecksum(input, TEST_KEY);
    expect(first).toBe(second);
  });
});

describe("verifyBonumChecksum", () => {
  it("returns true for matching checksum", () => {
    const result = verifyBonumChecksum("test payload", testHeader, TEST_KEY);
    expect(result).toBe(true);
  });

  it("throws on mismatching checksum", () => {
    expect(() => verifyBonumChecksum("test payload", verifyMismatchHeader, TEST_KEY)).toThrow(
      "Invalid Bonum webhook checksum.",
    );
  });

  it("throws on empty header", () => {
    expect(() => verifyBonumChecksum("test payload", "", TEST_KEY)).toThrow(
      "Missing x-checksum-v2 header.",
    );
  });
});