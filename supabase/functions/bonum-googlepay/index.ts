/**
 * Bonum Google Pay Edge Function (DAISO-BONUM-TEST-FIX-2026-12-26).
 *
 * Actions:
 *   process — calls Bonum V2 /api/v2/payment/process/google with the
 *            gateway "bonumpsp", merchant id (BCR2DN6D6KTO56ZW from published
 *            test-env docs), and android package (daiso.app). The
 *            x-merchant-key header carries the merchant key server-side only.
 *   status — re-reads the Google Pay process response and returns the
 *            observed payment state.
 *
 * Secrets (BONUM_API_BASE_URL, BONUM_APP_SECRET, BONUM_TERMINAL,
 * BONUM_WEBHOOK_SECRET, BONUM_MERCHANT_KEY) live in Supabase secrets only —
 * never in the client bundle, responses, or logs. Read only via
 * bonumSecrets(get) — never print, copy, or commit.
 */
import { bonumSecrets, buildGooglePayMerchantHeaders, resolveBonumPaymentState } from "../_shared/bonum.ts";

type GooglePayProcessInput = {
  orderToken: string;
  amount: number;
  gpayToken: string;
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });

  try {
    const body = await request.json() as GooglePayProcessInput;
    const secrets = bonumSecrets((name) => Deno.env.get(name));

    const amount = Math.round(Number(body.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      return new Response(JSON.stringify({ error: { code: "invalid_amount" } }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (typeof body.gpayToken !== "string" || body.gpayToken.trim().length === 0) {
      return new Response(JSON.stringify({ error: { code: "missing_gpay_token" } }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const merchantKey = secrets.merchantKey;
    const gpayToken = body.gpayToken.trim();
    const apiBase = secrets.apiBaseUrl;

    // Build the Google Pay V2 processing request per published docs.
    const requestBody = {
      gateway: "bonumpsp",
      merchantId: "BCR2DN6D6KTO56ZW",
      package: "daiso.app",
      amount,
      currency: "MNT",
      order_token: body.orderToken,
      payment_token: gpayToken,
    };

    // Direct HTTP request to Bonum V2 API (server-side only).
    const bonumApiUrl = `${apiBase}/api/v2/payment/process/google`;
    const merchantHeaders = { "x-merchant-key": merchantKey };

    const fetch = globalThis.fetch;
    if (!fetch) throw new Error("fetch not available");

    const resp = await fetch(bonumApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...merchantHeaders,
      },
      body: JSON.stringify(requestBody),
    });

    const data = await resp.json();
    const paymentState = resolveBonumPaymentState(typeof data.status === "string" ? data.status : null);

    return new Response(JSON.stringify({
      ok: resp.ok,
      status: paymentState,
      gateway: "bonumpsp",
      merchantId: "BCR2DN6D6KTO56ZW",
      amount: data.amount,
      orderToken: body.orderToken,
    }), {
      status: resp.ok ? 200 : resp.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[Bonum Google Pay] Processing failed:", (error as Error).message);
    return new Response(JSON.stringify({ error: { code: "processing_failed", message: (error as Error).message } }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});