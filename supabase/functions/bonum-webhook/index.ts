/**
 * Bonum webhook Edge Function (DAISO-BONUM-TEST-FIX-2026-12-26).
 *
 * Security model:
 *   1. Read the RAW request body before parsing (checksum signs exact bytes).
 *   2. Verify the x-checksum-v2 header against the raw body (algorithm
 *      isolated in _shared/bonum.ts computeBonumChecksum; currently
 *      HMAC-SHA256(rawBody, MERCHANT_CHECKSUM_KEY) hex — confirmed from
 *      published test-env docs).
 *   3. Never trust the event payload: re-read the invoice from Bonum.
 *   4. Apply the observed state idempotently — duplicate event ids and
 *      events that would downgrade a final state are acknowledged and
 *      skipped (see shouldApplyBonumEvent).
 *   5. Ack 2xx only after processing; Bonum retries on failure and the
 *      event-id log makes retries safe.
 */
import {
  applyBonumStateToOrder,
  bonumRequest,
  bonumSecrets,
  errorResponse,
  jsonResponse,
  loadOrder,
  optionsResponse,
  resolveBonumPaymentState,
} from "../_shared/bonum-server.ts";
import { verifyBonumChecksum } from "../_shared/bonum.ts";

type BonumEvent = {
  id?: string;
  event_id?: string;
  type?: string;
  status?: string;
  data?: {
    id?: string;
    invoice_id?: string;
    order_token?: string;
    status?: string;
  };
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return optionsResponse();
  if (request.method !== "POST") return jsonResponse({ error: { code: "method_not_allowed" } }, 405);

  const rawBodyBytes = new Uint8Array(await request.arrayBuffer());
  const secrets = bonumSecrets((name) => Deno.env.get(name));

  try {
    await verifyBonumChecksum(
      rawBodyBytes,
      request.headers.get("x-checksum-v2"),
      secrets.webhookSecret,
    );
  } catch (error) {
    console.error("[Bonum webhook] Checksum rejected:", (error as Error).message);
    return jsonResponse({ error: { code: "invalid_checksum" } }, 401);
  }

  try {
    const event = JSON.parse(new TextDecoder().decode(rawBodyBytes)) as BonumEvent;
    const eventId = event.id ?? event.event_id ?? "";

    // Keep an unauthenticated verification ping cheap and harmless.
    if (!event.type && !event.status && !event.data) {
      return jsonResponse({ received: true });
    }

    const invoiceId = event.data?.invoice_id ?? event.data?.id ?? "";
    const orderToken = event.data?.order_token ?? "";
    if (!invoiceId && !orderToken) {
      throw new Error("Bonum webhook event carries neither invoice_id nor order_token.");
    }

    // Re-read the invoice from Bonum; the payload is only a hint.
    const invoiceIdForFetch = invoiceId || "";
    const invoiceResponse = await bonumRequest<Record<string, unknown>>(
      secrets,
      invoiceIdForFetch
        ? `/api/v1/invoices/${encodeURIComponent(invoiceIdForFetch)}`
        : `/api/v1/invoices/by-order/${encodeURIComponent(orderToken)}`,
    );
    const record = invoiceResponse ?? {};
    const observed = resolveBonumPaymentState(
      typeof record.status === "string" ? record.status : event.data?.status ?? null,
    );

    const invoiceAmount = Math.round(Number(record.amount));
    const invoiceOrderToken =
      typeof record.order_token === "string" ? record.order_token : orderToken;
    if (!invoiceOrderToken) throw new Error("Bonum invoice has no order_token.");

    const order = await loadOrder(invoiceOrderToken);
    if (Number.isFinite(invoiceAmount) && invoiceAmount !== Math.round(Number(order.total))) {
      throw new Error("Bonum webhook amount does not match the order total.");
    }

    await applyBonumStateToOrder(order, observed, {
      invoiceId: invoiceIdForFetch || null,
      providerRef: invoiceIdForFetch || null,
      eventId: eventId || `status:${observed}:${record.updated_at ?? ""}`,
    });

    return jsonResponse({ received: true, event_id: eventId });
  } catch (error) {
    console.error("[Bonum webhook] Processing failed:", (error as Error).message);
    return errorResponse(error);
  }
});