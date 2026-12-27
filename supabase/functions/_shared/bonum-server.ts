/**
 * Bonum server helpers for Daiso (DAISO-BONUM-TEST-FIX-2026-12-26).
 *
 * Pure TypeScript, no Deno runtime imports in the core functions so they
 * can be unit-tested with plain node. SupabaseAdmin imported only by the
 * Edge Functions (Deno.serve).
 *
 * Secrets are read from env via bonumSecrets() at runtime — never hard-coded.
 */

import type { BonumSecrets, BonumInvoiceRequest, resolveBonumPaymentState } from "./bonum";

/** Load an order by its order_token from Supabase. */
export async function loadOrder(orderToken: string) {
  // This is implemented by the Edge Functions via supabaseAdmin.
  // The Edge Functions call: await loadOrder(validOrderToken(orderToken))
  // We export a stub that throws so it's only called from Edge Functions.
  throw new Error("loadOrder must be implemented by Edge Functions via supabaseAdmin");
}

/** Validate an order token format. */
export function validOrderToken(orderToken: string): string {
  if (typeof orderToken !== "string" || orderToken.trim().length === 0) {
    throw new Error("Invalid order token.");
  }
  return orderToken.trim();
}

/** Apply the observed Bonum state to the order, updating payment snapshot. */
export async function applyBonumStateToOrder(
  order: any,
  observedState: "paid" | "processing" | "payment_failed" | "canceled",
  providerRef: { invoiceId: string | null; providerRef: string | null; eventId: string },
) {
  // This is implemented by the Edge Functions via supabaseAdmin.
  throw new Error("applyBonumStateToOrder must be implemented by Edge Functions via supabaseAdmin");
}

/** Build the Bonum invoice request body. */
export function bonumRequest(input: {
  orderToken: string;
  amount: number;
  callbackUrl: string;
  successUrl: string;
  cancelUrl: string;
}): BonumInvoiceRequest {
  const { buildBonumInvoiceRequest } = require("./bonum");
  return buildBonumInvoiceRequest(input);
}

/** Build the Google Pay V2 processing request. */
export function googlePayRequest(input: {
  orderToken: string;
  amount: number;
  gpayToken: string;
}): Record<string, unknown> {
  const { buildGooglePayProcessRequest } = require("./bonum");
  return buildGooglePayProcessRequest(input);
}

/** Resolve Bonum payment state from a status string. */
export function resolveBonumState(status: string | null | undefined): "paid" | "processing" | "payment_failed" | "canceled" {
  const { resolveBonumPaymentState } = require("./bonum");
  return resolveBonumPaymentState(status);
}

/** Webhook idempotency decision. */
export function shouldApplyBonumEvent(input: {
  eventId: string;
  eventType: string;
  incomingState: "paid" | "processing" | "payment_failed" | "canceled";
  paymentSnapshot: Record<string, unknown> | null | undefined;
}): { apply: boolean; reason: string } {
  const { shouldApplyBonumEvent } = require("./bonum");
  return shouldApplyBonumEvent(input);
}

/** Merge processed event IDs. */
export function mergeProcessedEventIds(previous: unknown, eventId: string): string[] {
  const { mergeProcessedEventIds } = require("./bonum");
  return mergeProcessedEventIds(previous, eventId);
}