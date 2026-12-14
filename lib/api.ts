import { supabase } from '@/lib/supabase';
import type {
  CartItem,
  FreightType,
  Fulfillment,
  MyOrder,
  OrderDetails,
  PaymentMethod,
  PlacedOrder,
  Profile,
  ShippingRate,
} from '@/lib/types';

export type ApiResult<T> = { data: T; error: null } | { data: null; error: string };

const CATALOG_ERROR = 'catalog_error';

/** KRW -> MNT rate from the app row. Null means the row or value is missing. */
export async function fetchExchangeRate(): Promise<ApiResult<number | null>> {
  const { data, error } = await supabase.from('app').select('exchange_rate').eq('id', 1).limit(1);
  if (error) return { data: null, error: CATALOG_ERROR };
  const row = ((data ?? []) as { exchange_rate: number | null }[])[0];
  const rate = row?.exchange_rate;
  return { data: typeof rate === 'number' && rate > 0 ? rate : null, error: null };
}

let shippingRatesCache: ShippingRate[] | null = null;
let paymentSettingsCache: Record<string, string> | null = null;

const RELATION_MISSING = /could not find the table|PGRST205|relation .* does not exist/i;

function isRelationMissing(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return RELATION_MISSING.test(message);
}

export function invalidateShippingRates(): void {
  shippingRatesCache = null;
}

export function invalidatePaymentSettings(): void {
  paymentSettingsCache = null;
}

/*
 * shipping_rates / payment_settings exist in the local migrations but are not
 * deployed on the live project. A missing-table error must not crash the admin
 * or payment screens: degrade to empty (fees/payment details not yet decided)
 * instead of surfacing a 404. Any other error still fails loudly.
 */
export async function fetchShippingRates(): Promise<ApiResult<ShippingRate[]>> {
  if (shippingRatesCache) return { data: shippingRatesCache, error: null };
  const { data, error } = await supabase.from('shipping_rates').select('*');
  if (error) {
    if (isRelationMissing(error)) {
      shippingRatesCache = [];
      return { data: [], error: null };
    }
    return { data: null, error: CATALOG_ERROR };
  }
  shippingRatesCache = (data ?? []) as ShippingRate[];
  return { data: shippingRatesCache, error: null };
}

export async function fetchPaymentSettings(): Promise<ApiResult<Record<string, string>>> {
  if (paymentSettingsCache) return { data: paymentSettingsCache, error: null };
  const { data, error } = await supabase.from('payment_settings').select('key, value');
  if (error) {
    if (isRelationMissing(error)) {
      paymentSettingsCache = {};
      return { data: {}, error: null };
    }
    return { data: null, error: CATALOG_ERROR };
  }
  const settings: Record<string, string> = {};
  for (const row of (data ?? []) as { key: string; value: string }[]) {
    settings[row.key] = row.value;
  }
  paymentSettingsCache = settings;
  return { data: settings, error: null };
}

export type PlaceOrderInput = {
  name: string;
  phone: string;
  fulfillment: Fulfillment;
  pickupStore: string;
  address: string;
  freightType: FreightType | null;
  items: CartItem[];
};

export async function placeOrder(input: PlaceOrderInput): Promise<ApiResult<PlacedOrder>> {
  const { data, error } = await supabase.rpc('place_order', {
    p_customer_name: input.name,
    p_phone: input.phone,
    p_fulfillment: input.fulfillment,
    p_pickup_store: input.pickupStore,
    p_address: input.address,
    p_freight_type: input.freightType ?? '',
    p_items: input.items.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
    })),
  });
  if (error) return { data: null, error: error.message };
  if (!isPlacedOrder(data)) return { data: null, error: 'invalid_response' };
  return { data, error: null };
}

export async function lookupOrder(orderNumber: string, phone: string): Promise<ApiResult<OrderDetails | null>> {
  const { data, error } = await supabase.rpc('lookup_order', {
    p_order_number: orderNumber,
    p_phone: phone,
  });
  if (error) return { data: null, error: error.message };
  if (data === null) return { data: null, error: null };
  if (!isOrderDetails(data)) return { data: null, error: 'invalid_response' };
  return { data, error: null };
}

export type SupportRequestInput = {
  orderNumber: string;
  phone: string;
  requestType: 'cancel' | 'return' | 'other';
  message: string;
};

export async function submitSupportRequest(input: SupportRequestInput): Promise<ApiResult<true>> {
  const { error } = await supabase.from('support_requests').insert({
    order_number: input.orderNumber || null,
    phone: input.phone,
    request_type: input.requestType,
    message: input.message,
  });
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}

export async function fetchProfile(userId: string): Promise<ApiResult<Profile | null>> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, contact_email')
    .eq('id', userId)
    .maybeSingle();
  if (error) return { data: null, error: CATALOG_ERROR };
  return { data: (data as Profile | null) ?? null, error: null };
}

export type SaveProfileInput = {
  id: string;
  fullName: string;
  phone: string;
  contactEmail: string | null;
};

export async function saveProfile(input: SaveProfileInput): Promise<ApiResult<true>> {
  const { error } = await supabase.from('profiles').upsert({
    id: input.id,
    full_name: input.fullName,
    phone: input.phone,
    contact_email: input.contactEmail,
    updated_at: new Date().toISOString(),
  });
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}

export async function fetchMyOrders(): Promise<ApiResult<MyOrder[]>> {
  const { data, error } = await supabase
    .from('orders')
    .select(
      'order_number, status, fulfillment, total_mnt, created_at, order_items(product_name, image_url, unit_price_mnt, quantity, line_total_mnt)',
    )
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: CATALOG_ERROR };
  return { data: (data ?? []) as MyOrder[], error: null };
}

export type ReportPaymentInput = {
  orderNumber: string;
  phone: string;
  method: PaymentMethod;
};

export async function reportPayment(input: ReportPaymentInput): Promise<ApiResult<true>> {
  const { error } = await supabase.rpc('report_payment', {
    p_order_number: input.orderNumber,
    p_phone: input.phone,
    p_method: input.method,
  });
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}

function isPlacedOrder(value: unknown): value is PlacedOrder {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as PlacedOrder).order_number === 'string' &&
    typeof (value as PlacedOrder).total_mnt === 'number'
  );
}

function isOrderDetails(value: unknown): value is OrderDetails {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as OrderDetails).order_number === 'string' &&
    Array.isArray((value as OrderDetails).items)
  );
}
