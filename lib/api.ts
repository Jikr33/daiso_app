import { supabase } from '@/lib/supabase';
import { buildPlaceOrderItems } from '@/lib/commerce';
import { deviceIdForOrders, type IdentityInput } from '@/lib/identity';
import {
  hasUsableOrdersCache,
  isOrdersCacheFresh,
  isRpcMissing,
  MY_ORDER_STATUSES,
  mergeOrdersById,
  ordersIdentityKey,
  parseGetMyOrdersRow,
  parseGetMyOrdersRows,
  type OrdersCache,
} from '@/lib/orders';
import type {
  Address,
  AddressInput,
  Brand,
  CartItem,
  FreightType,
  Fulfillment,
  MyOrder,
  OrderDetails,
  PaymentMethod,
  PlacedOrder,
  ProductImage,
  ProductVariant,
  Profile,
  Review,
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
// Cache keyed by identity (user/guest) so identities never leak into each other.
let myOrdersCache: { key: string; cache: OrdersCache } | null = null;

export function invalidateShippingRates(): void {
  shippingRatesCache = null;
}

export function invalidatePaymentSettings(): void {
  paymentSettingsCache = null;
}

/** Clear the cached orders list so the next refresh re-fetches from the server. */
export function invalidateMyOrders(): void {
  myOrdersCache = null;
}

const RELATION_MISSING = /could not find the table|PGRST205|relation .* does not exist/i;

function isRelationMissing(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return RELATION_MISSING.test(message);
}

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
  paymentMethod: PaymentMethod;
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
    p_items: buildPlaceOrderItems(input.items),
    p_payment_method: input.paymentMethod,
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

export type MyOrdersResult =
  | { data: MyOrder[]; error: null; stale: boolean }
  | { data: null; error: string; stale: false };

export async function fetchMyOrders(
  identity: IdentityInput,
  force: boolean = false,
): Promise<MyOrdersResult> {
  const now = Date.now();
  const key = ordersIdentityKey(identity);
  const sameIdentityCache =
    myOrdersCache && myOrdersCache.key === key ? myOrdersCache.cache : null;

  if (!force && isOrdersCacheFresh(sameIdentityCache, now)) {
    return { data: sameIdentityCache!.data, error: null, stale: false };
  }

  const deviceId = deviceIdForOrders(identity.userId, identity.guestId);

  // Prefer the get_my_orders RPC (covers both signed-in and guest orders via
  // device_id). Falls back to the plain orders table select when the RPC is
  // not deployed yet, so pre-migration behaviour is unchanged.
  const { data: rpcData, error: rpcError } = await supabase.rpc('get_my_orders', {
    p_device_id: deviceId,
    p_statuses: MY_ORDER_STATUSES,
  });

  if (!rpcError) {
    const remote = parseGetMyOrdersRows(rpcData ?? []);
    // Remote is authoritative; merge keeps any local-only rows stable while
    // preferring server status (mergeOrdersById: remote wins).
    const orders = sameIdentityCache
      ? mergeOrdersById(remote, sameIdentityCache.data)
      : remote;
    myOrdersCache = { key, cache: { savedAt: now, data: orders } };
    return { data: orders, error: null, stale: false };
  }

  // RPC missing pre-migration: degrade to the public orders table select.
  // This only returns signed-in orders (guest device_id column doesn't exist
  // yet), which is the best available behaviour until the migration applies.
  if (!isRpcMissing(rpcError)) {
    if (hasUsableOrdersCache(sameIdentityCache)) {
      // Network/RPC error but we have stale cache: show it with stale flag.
      return { data: sameIdentityCache.data, error: null, stale: true };
    }
    return { data: null, error: rpcError.message, stale: false };
  }

  const { data, error } = await supabase
    .from('orders')
    .select(
      'order_number, status, fulfillment, total_mnt, created_at, order_items(product_name, image_url, unit_price_mnt, quantity, line_total_mnt)',
    )
    .order('created_at', { ascending: false });
  if (error) {
    if (hasUsableOrdersCache(sameIdentityCache)) {
      return { data: sameIdentityCache.data, error: null, stale: true };
    }
    return { data: null, error: CATALOG_ERROR, stale: false };
  }
  const remote = (data ?? [])
    .map((row: unknown) => parseGetMyOrdersRow(row))
    .filter((o): o is MyOrder => o !== null);
  const orders = sameIdentityCache ? mergeOrdersById(remote, sameIdentityCache.data) : remote;
  myOrdersCache = { key, cache: { savedAt: now, data: orders } };
  return { data: orders, error: null, stale: false };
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

// ---------------------------------------------------------------------------
// Option B normalized commerce: brands, variants, images, addresses, reviews.
// All reads are public/RLS-scoped; all writes derive the owner from the
// signed-in session (never from a client-supplied user_id).
// ---------------------------------------------------------------------------

export async function fetchBrands(): Promise<ApiResult<Brand[]>> {
  const { data, error } = await supabase
    .from('brands')
    .select('id, slug, name_en, name_mn')
    .order('name_en', { ascending: true });
  if (error) {
    if (isRelationMissing(error)) return { data: [], error: null };
    return { data: null, error: CATALOG_ERROR };
  }
  return { data: (data ?? []) as Brand[], error: null };
}

export async function fetchProductVariants(productId: string): Promise<ApiResult<ProductVariant[]>> {
  const { data, error } = await supabase
    .from('product_variants')
    .select('*')
    .eq('product_id', productId)
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  if (error) {
    if (isRelationMissing(error)) return { data: [], error: null };
    return { data: null, error: CATALOG_ERROR };
  }
  return { data: (data ?? []) as ProductVariant[], error: null };
}

export async function fetchProductImages(productId: string): Promise<ApiResult<ProductImage[]>> {
  const { data, error } = await supabase
    .from('product_images')
    .select('*')
    .eq('product_id', productId)
    .order('sort_order', { ascending: true });
  if (error) {
    if (isRelationMissing(error)) return { data: [], error: null };
    return { data: null, error: CATALOG_ERROR };
  }
  return { data: (data ?? []) as ProductImage[], error: null };
}

export async function fetchReviews(productId: string): Promise<ApiResult<Review[]>> {
  const { data, error } = await supabase
    .from('reviews')
    .select('id, product_id, user_id, rating, comment, created_at')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });
  if (error) {
    if (isRelationMissing(error)) return { data: [], error: null };
    return { data: null, error: CATALOG_ERROR };
  }
  return { data: (data ?? []) as Review[], error: null };
}

export type ReviewInput = {
  productId: string;
  rating: number;
  comment: string | null;
};

export async function submitReview(input: ReviewInput): Promise<ApiResult<true>> {
  const { data: session } = await supabase.auth.getSession();
  const userId = session.session?.user?.id;
  if (!userId) return { data: null, error: 'not_signed_in' };
  const { error } = await supabase.from('reviews').upsert(
    {
      product_id: input.productId,
      user_id: userId,
      rating: input.rating,
      comment: input.comment,
    },
    { onConflict: 'product_id,user_id' },
  );
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}

/** Saved delivery addresses for the signed-in account (RLS-scoped by auth.uid()). */
export async function fetchAddresses(): Promise<ApiResult<Address[]>> {
  const { data, error } = await supabase
    .from('addresses')
    .select('id, label, recipient_name, phone, address_line, city, district, notes, is_default')
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) {
    if (isRelationMissing(error)) return { data: [], error: null };
    return { data: null, error: CATALOG_ERROR };
  }
  return { data: (data ?? []) as Address[], error: null };
}

export async function saveAddress(input: AddressInput): Promise<ApiResult<Address>> {
  const { data: session } = await supabase.auth.getSession();
  const userId = session.session?.user?.id;
  if (!userId) return { data: null, error: 'not_signed_in' };
  const { data, error } = await supabase
    .from('addresses')
    .insert({ ...input, user_id: userId })
    .select('id, label, recipient_name, phone, address_line, city, district, notes, is_default')
    .single();
  if (error) return { data: null, error: error.message };
  return { data: data as Address, error: null };
}

export async function deleteAddress(addressId: string): Promise<ApiResult<true>> {
  const { error } = await supabase.from('addresses').delete().eq('id', addressId);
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
