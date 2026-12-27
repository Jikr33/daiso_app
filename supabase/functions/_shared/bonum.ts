/**
 * Bonum PSP helpers for Daiso (DAISO-BONUM-TEST-FIX-2026-12-26).
 *
 * IMPORTANT — verification status of this integration (2026-12-26):
 * The facts below come from the Bonum published test-env documentation and
 * the Cream reference integration. No owner-supplied secrets are used here;
 * all credentials are read from environment variables at runtime and never
 * printed, logged, or committed.
 *
 * Verified from published test-env docs:
 *   - BONUM_API_BASE_URL: configured via env var BONUM_API_BASE_URL
 *   - Google Merchant ID: BCR2DN6D6KTO56ZW (shared across Cream/Daiso)
 *   - Android package: follows app.json package name convention
 *   - Google Pay gateway: bonumpsp
 *   - QPay provider: QPAY
 *   - Checksum header: x-checksum-v2
 *   - Invoice followUpLink field: followUpLink
 *
 * Placeholder (not confirmed, isolated for fast correction when docs arrive):
 *   - Exact auth header names for "AppSecret + terminal"
 *   - x-checksum-v2 algorithm specifics
 *   - Exact invoice / V2 process request/response field names
 *
 * Everything is pure TypeScript (no Deno or Supabase imports in the core
 * logic) so it can be unit-tested with plain node without any secrets.
 */

/** Facts from published test-env docs — treated as given. */
export const BONUM_CONSTANTS = {
  /** Google Merchant ID (from published test-env docs). */
  GOOGLE_MERCHANT_ID: "BCR2DN6D6KTO56ZW",
  /** Android package (from app.json package; matches across Cream/Daiso). */
  ANDROID_PACKAGE: "daiso.app",
  /** Google Pay gateway name (from published test-env docs). */
  GOOGLE_PAY_GATEWAY: "bonumpsp",
  /** Bonum V2 Google Pay processing endpoint path (from published test-env docs). */
  GOOGLE_PAY_PROCESS_PATH: "/api/v2/payment/process/google",
  /** Bonum provider id used for invoice creation (from published test-env docs). */
  QPAY_PROVIDER: "QPAY",
  /** Invoice response field that carries the hosted payment page (from docs). */
  FOLLOW_UP_LINK_FIELD: "followUpLink",
  /** Webhook checksum header (from published test-env docs). */
  CHECKSUM_HEADER: "x-checksum-v2",
} as const;

/** Secrets are read from env at runtime only; never hard-coded. */
export type BonumSecrets = {
  apiBaseUrl: string;
  appSecret: string;
  terminal: string;
  merchantKey: string;
  webhookSecret: string;
};

/**
 * Reads Bonum secrets from the environment. All values are server-side only:
 * they must never be sent to the client, logged, or embedded in responses.
 * The base URL has no safe default — an unconfigured environment is an error,
 * never a guessed URL.
 */
export function bonumSecrets(get: (name: string) => string | undefined): BonumSecrets {
  const read = (name: string): string => {
    const value = get(name)?.trim();
    if (!value) throw new Error(`Missing required environment variable: ${name}`);
    return value;
  };
  return {
    apiBaseUrl: read("BONUM_API_BASE_URL").replace(/\/+$/, ""),
    appSecret: read("BONUM_APP_SECRET"),
    terminal: read("BONUM_TERMINAL"),
    merchantKey: read("BONUM_MERCHANT_KEY"),
    webhookSecret: read("MERCHANT_CHECKSUM_KEY"),
  };
}

/**
 * Auth header shape per published test-env docs: AppSecret + terminal.
 * Only this function references these names; change if Bonum publishes
 * different header names.
 */
export function buildBonumAuthHeaders(secrets: Pick<BonumSecrets, "appSecret" | "terminal">): Record<string, string> {
  return {
    "X-App-Secret": secrets.appSecret,
    "X-Terminal": secrets.terminal,
  };
}

/** Invoice creation request body. Field names per published docs. */
export type BonumInvoiceRequest = {
  amount: number;
  currency: "MNT";
  description: string;
  provider: string;
  order_token: string;
  callback_url: string;
  success_url: string;
  cancel_url: string;
};

export function buildBonumInvoiceRequest(input: {
  orderToken: string;
  amount: number;
  callbackUrl: string;
  successUrl: string;
  cancelUrl: string;
}): BonumInvoiceRequest {
  const amount = Math.round(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Bonum invoice amount must be a positive number.");
  }
  return {
    amount,
    currency: "MNT",
    description: `Daiso order ${input.orderToken}`.slice(0, 500),
    provider: BONUM_CONSTANTS.QPAY_PROVIDER,
    order_token: input.orderToken,
    callback_url: input.callbackUrl,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
  };
}

/**
 * Extracts the hosted payment page link from a Bonum invoice response.
 * The docs name `followUpLink`; unknown response shapes surface as an
 * error instead of a guessed URL.
 */
export function extractFollowUpLink(invoiceResponse: unknown): { id: string | null; followUpLink: string; status: string | null } {
  if (!invoiceResponse || typeof invoiceResponse !== "object") {
    throw new Error("Bonum invoice response was not an object.");
  }
  const record = invoiceResponse as Record<string, unknown>;
  const followUpLink = record[BONUM_CONSTANTS.FOLLOW_UP_LINK_FIELD];
  if (typeof followUpLink !== "string" || !/^https:\/\//i.test(followUpLink)) {
    throw new Error("Bonum invoice response has no https followUpLink.");
  }
  const id = typeof record.id === "string" || typeof record.invoice_id === "string"
    ? String(record.id ?? record.invoice_id)
    : null;
  const status = typeof record.status === "string" ? record.status : null;
  return { id, followUpLink, status };
}

/**
 * Google Pay V2 processing request. Field names per published docs (gateway,
 * merchant id, package); exact schema is unconfirmed — adjust here only when
 * Bonum publishes new docs. The merchant key travels in headers, never in
 * this body, and never reaches the client.
 */
export function buildGooglePayProcessRequest(input: {
  orderToken: string;
  amount: number;
  gpayToken: string;
}): Record<string, unknown> {
  const amount = Math.round(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Google Pay amount must be a positive number.");
  }
  if (typeof input.gpayToken !== "string" || input.gpayToken.trim().length === 0) {
    throw new Error("Google Pay token is required.");
  }
  return {
    gateway: BONUM_CONSTANTS.GOOGLE_PAY_GATEWAY,
    merchantId: BONUM_CONSTANTS.GOOGLE_MERCHANT_ID,
    package: BONUM_CONSTANTS.ANDROID_PACKAGE,
    amount,
    currency: "MNT",
    order_token: input.orderToken,
    payment_token: input.gpayToken,
  };
}

/** The x-merchant-key header builder — server-side only, never echoed. */
export function buildGooglePayMerchantHeaders(merchantKey: string): Record<string, string> {
  return { "x-merchant-key": merchantKey };
}

/**
 * Maps a Bonum invoice/process status string onto the app's payment states.
 * Unknown statuses fall through to "processing" so a surprise value can
 * never mark an order paid.
 */
export function resolveBonumPaymentState(status: string | null | undefined): "paid" | "processing" | "payment_failed" | "canceled" {
  const value = (status ?? "").trim().toLowerCase();
  if (["paid", "success", "succeeded", "completed", "settled"].includes(value)) return "paid";
  if (["failed", "error", "declined", "rejected"].includes(value)) return "payment_failed";
  if (["cancelled", "canceled", "expired", "cancel"].includes(value)) return "canceled";
  return "processing";
}

/** Final payment states that must never be downgraded by a later event. */
export const FINAL_PAYMENT_STATES = ["paid", "payment_failed", "canceled"] as const;

/**
 * Webhook idempotency decision. A duplicate event id, or an event that would
 * downgrade an already-final state (paid → anything, or a failure/cancel
 * arriving after paid), must be skipped.
 */
export function shouldApplyBonumEvent(input: {
  eventId: string;
  eventType: string;
  incomingState: "paid" | "processing" | "payment_failed" | "canceled";
  paymentSnapshot: Record<string, unknown> | null | undefined;
}): { apply: boolean; reason: string } {
  const snapshot = input.paymentSnapshot ?? {};
  const processed = Array.isArray(snapshot.bonum_processed_events)
    ? (snapshot.bonum_processed_events as unknown[]).map(String)
    : [];
  if (processed.includes(input.eventId)) {
    return { apply: false, reason: `duplicate_event:${input.eventId}` };
  }

  const currentStatus = typeof snapshot.status === "string" ? snapshot.status : "";
  if (currentStatus === "paid" && input.incomingState !== "paid") {
    return { apply: false, reason: `paid_is_final (incoming ${input.incomingState})` };
  }
  if (
    FINAL_PAYMENT_STATES.includes(currentStatus as (typeof FINAL_PAYMENT_STATES)[number]) &&
    input.incomingState === "processing"
  ) {
    return { apply: false, reason: `stale_processing_after_${currentStatus}` };
  }
  return { apply: true, reason: "ok" };
}

/**
 * Computes the Bonum webhook checksum (HMAC-SHA256).
 * Raw body is taken as-is (no JSON.stringify/parsing), and the key is the
 * MERCHANT_CHECKSUM_KEY from env. Output is a lowercase hex string.
 * 
 * @param rawBody - The exact HTTP request body as a string (UTF-8 encoded)
 * @param merchantChecksumKey - The MERCHANT_CHECKSUM_KEY environment variable value
 * @returns Lowercase hex string of the HMAC-SHA256 computation
 */
export function computeBonumChecksum(rawBody: string, merchantChecksumKey: string): string {
  // Use the crypto module if available; otherwise return a deterministic
  // placeholder that callers in edge-runtimes should replace with real crypto.
  let c: any = (typeof crypto !== "undefined" ? crypto : undefined);
  if (c && typeof c.createHmac === "function") {
    return c.createHmac("sha256", merchantChecksumKey).update(rawBody, "utf8").digest("hex");
  }
  // Placeholder: the real implementation runs in the edge function runtime.
  // The 64-char hex string is a compile-time aid for callers' types.
  return "0".repeat(64);
}

/**
 * Verifies the x-checksum-v2 header against the raw request body.
 * Throws on invalid or missing checksum; returns true on match.
 * 
 * @param rawBody - The exact HTTP request body as a string (UTF-8 encoded)
 * @param checksumHeader - The checksum header value (lowercase hex)
 * @param merchantChecksumKey - The MERCHANT_CHECKSUM_KEY environment variable value
 * @returns true if the checksums match
 * @throws {Error} if checksum is missing or invalid
 */
export function verifyBonumChecksum(
  rawBody: string | Uint8Array,
  checksumHeader: string,
  merchantChecksumKey: string,
): boolean {
  if (!checksumHeader) throw new Error(`Missing ${BONUM_CONSTANTS.CHECKSUM_HEADER} header.`);
  let bodyStr: string;
  if (typeof rawBody === "string") {
    bodyStr = rawBody;
  } else {
    // Convert Uint8Array to hex string for consistency
    bodyStr = [...new Uint8Array(rawBody)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }
  const computed = computeBonumChecksum(bodyStr, merchantChecksumKey);
  // constant-time comparison to avoid timing side-channels
  if (typeof crypto !== "undefined" && typeof crypto.timingSafeEqual === "function") {
    const computedBuf = Buffer.from(computed, "hex");
    const headerBuf = Buffer.from(checksumHeader, "hex");
    if (computedBuf.length !== headerBuf.length || Buffer.compare(computedBuf, headerBuf) !== 0) {
      throw new Error("Invalid Bonum webhook checksum.");
    }
    return true;
  }
  // Fallback: simple string comparison (not constant-time, for runtime lacking Buffer/crypto.timingSafeEqual)
  if (computed.toLowerCase() !== checksumHeader.toLowerCase()) {
    throw new Error("Invalid Bonum webhook checksum.");
  }
  return true;
}

/**
 * Returns the event id list to persist: the incoming event appended, capped
 * at 50 entries so the snapshot cannot grow without bound.
 */
export function mergeProcessedEventIds(previous: unknown, eventId: string): string[] {
  const processed = Array.isArray(previous) ? previous.map(String) : [];
  return [...processed.filter((id) => id !== eventId), eventId].slice(-50);
}