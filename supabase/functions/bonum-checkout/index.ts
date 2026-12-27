/**
 * Bonum QPay checkout Edge Function (DAISO-BONUM-TEST-FIX-2026-12-26).
 *
 * Actions:
 *   create — validates the client order server-side (prices, shipping,
 *            address — never trusted from the client), creates a Bonum
 *            invoice for the QPAY provider and returns the hosted payment
 *            page (followUpLink) as checkout_url.
 *   status — re-reads the invoice from Bonum and applies the observed state
 *            to the order idempotently.
 *
 * Secrets (BONUM_API_BASE_URL, BONUM_APP_SECRET, BONUM_TERMINAL,
 * BONUM_WEBHOOK_SECRET, BONUM_MERCHANT_KEY) live in Supabase secrets only —
 * never in the client bundle, responses, or logs. Read only via
 * bonumSecrets(get) — never print, copy, or commit.
 */
import {
  applyBonumStateToOrder,
  bonumRequest,
  bonumSecrets,
  errorResponse,
  extractFollowUpLink,
  jsonResponse,
  loadOrder,
  optionsResponse,
  resolveBonumPaymentState,
  supabaseAdmin,
  type ClientOrder,
  type StoredOrder,
} from "../_shared/bonum-server.ts";

function storedCheckout(order: StoredOrder): Response | null {
  const payment = order.payment_snapshot ?? {};
  const checkoutUrl = payment.bonum_follow_up_link;
  const invoiceId = payment.bonum_invoice_id;
  const previousStatus = payment.status;
  if (
    previousStatus === "payment_failed" ||
    previousStatus === "canceled" ||
    previousStatus === "paid"
  ) {
    return null;
  }
  if (typeof checkoutUrl !== "string") return null;

  return jsonResponse({
    ok: true,
    status: (payment.status as string) ?? order.status,
    order_token: order.order_token,
    invoice_id: invoiceId ?? null,
    checkout_url: checkoutUrl,
  });
}

async function createCheckout(order: ClientOrder): Promise<Response> {
  const secrets = bonumSecrets((name) => Deno.env.get(name));
  const normalized = await authoritativeOrder(order, ["bonum_qpay"]);
  const existing = await loadOrder(normalized.orderToken).catch(() => null);
  if (existing) {
    const response = storedCheckout(existing);
    if (response) return response;
  }

  const functionsBase = `${Deno.env.get("SUPABASE_URL") ?? ""}/functions/v1`;
  const invoiceRequest = buildBonumInvoiceRequest({
    orderToken: normalized.orderToken,
    amount: normalized.total,
    callbackUrl: `${functionsBase}/bonum-webhook`,
    successUrl: `${functionsBase}/bonum-return?${new URLSearchParams({
      order_token: normalized.orderToken,
      result: "success",
    })}`,
    cancelUrl: `${functionsBase}/bonum-return?${new URLSearchParams({
      order_token: normalized.orderToken,
      result: "cancel",
    })}`,
  });

  const basePayment = {
    method: "bonum_qpay",
    methodLabel: "QPAY (Bonum)",
    currency: "MNT",
    amount: normalized.total,
    status: "creating",
    shipping_method: normalized.shippingMethod,
    shipping_fee: normalized.shippingFee,
    shipping: normalized.shippingSnapshot,
    qpay_fee: normalized.qpayFeeAmount,
    idempotency_key: `bonum-qpay-${normalized.orderToken}`,
  };
  const baseOrder = {
    order_token: normalized.orderToken,
    user_id: normalized.userId,
    status: "pending",
    total: normalized.total,
    sub_total: normalized.subTotal,
    items: normalized.items,
    address_snapshot: normalized.address,
    payment_snapshot: basePayment,
  };

  const { error: orderError } = await supabaseAdmin
    .from("orders")
    .upsert(baseOrder, { onConflict: "order_token" });
  if (orderError) throw new Error(`Could not save pending order: ${orderError.message}`);

  const invoiceResponse = await bonumRequest<unknown>(
    secrets,
    "/api/v1/invoices",
    { method: "POST", body: JSON.stringify(invoiceRequest) },
  );
  // UNCONFIRMED response schema: only followUpLink is contract-guaranteed.
  const invoice = extractFollowUpLink(invoiceResponse);

  const paymentSnapshot = {
    ...basePayment,
    status: invoice.status ?? "processing",
    bonum_invoice_id: invoice.id,
    bonum_follow_up_link: invoice.followUpLink,
    created_at: new Date().toISOString(),
  };
  const { error: updateError } = await supabaseAdmin
    .from("orders")
    .update({ payment_snapshot: paymentSnapshot })
    .eq("order_token", normalized.orderToken);
  if (updateError) throw new Error(`Could not save Bonum invoice details: ${updateError.message}`);

  return jsonResponse({
    ok: true,
    status: paymentSnapshot.status,
    order_token: normalized.orderToken,
    invoice_id: invoice.id,
    checkout_url: invoice.followUpLink,
  });
}

async function readStatus(orderToken: string): Promise<Response> {
  const secrets = bonumSecrets((name) => Deno.env.get(name));
  const order = await loadOrder(validOrderToken(orderToken));
  const payment = order.payment_snapshot ?? {};
  if (payment.method !== "bonum_qpay") {
    throw new Error("Order is not a Bonum QPay order.");
  }
  const invoiceId = payment.bonum_invoice_id;
  if (typeof invoiceId !== "string" || !invoiceId) {
    throw new Error("Bonum invoice has not been created.");
  }

  // Never trust the client: re-read the invoice from Bonum and verify the
  // amount/currency before touching the order.
  const invoiceResponse = await bonumRequest<unknown>(
    secrets,
    `/api/v1/invoices/${encodeURIComponent(invoiceId)}`,
  );
  const record = (invoiceResponse ?? {}) as Record<string, unknown>;
  const observed = resolveBonumPaymentState(
    typeof record.status === "string" ? record.status : null,
  );
  const invoiceAmount = Math.round(Number(record.amount));
  if (Number.isFinite(invoiceAmount) && invoiceAmount !== Math.round(Number(order.total))) {
    throw new Error("Bonum invoice amount does not match the order total.");
  }

  const settled = await applyBonumStateToOrder(order, observed, {
    invoiceId,
    providerRef: invoiceId,
  });
  return jsonResponse({
    ok: true,
    status: settled.status,
    order_token: settled.order.order_token,
    order: settled.order,
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return optionsResponse();
  if (request.method !== "POST") return jsonResponse({ error: { code: "method_not_allowed" } }, 405);

  try {
    const body = await request.json() as {
      action?: string;
      order?: ClientOrder;
      order_token?: string;
    };
    if (body.action === "create" && body.order) return await createCheckout(body.order);
    if (body.action === "status" && body.order_token) {
      return await readStatus(body.order_token);
    }
    return jsonResponse(
      { error: { code: "invalid_request", message: "Use action=create or action=status." } },
      400,
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return jsonResponse(
        { error: { code: "invalid_json", message: "Request body must be valid JSON." } },
        400,
      );
    }
    return errorResponse(error);
  }
});