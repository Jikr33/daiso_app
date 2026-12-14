import { supabase } from '@/lib/supabase';
import { invalidatePaymentSettings, invalidateShippingRates } from '@/lib/api';
import type { ApiResult } from '@/lib/api';
import type { FreightType, Fulfillment, PaymentMethod, SupportRequest } from '@/lib/types';

const ADMIN_ERROR = 'admin_error';

export type AdminOrder = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  fulfillment: Fulfillment;
  pickup_store: string | null;
  delivery_address: string | null;
  freight_type: FreightType | null;
  subtotal_mnt: number;
  shipping_fee_mnt: number | null;
  total_mnt: number;
  status: string;
  payment_method: PaymentMethod | null;
  created_at: string;
  order_items: { product_name: string; quantity: number; unit_price_mnt: number }[];
};

export async function checkIsAdmin(): Promise<ApiResult<boolean>> {
  const { data, error } = await supabase.rpc('is_admin');
  if (error) return { data: null, error: ADMIN_ERROR };
  return { data: data === true, error: null };
}

export async function fetchAdminOrders(): Promise<ApiResult<AdminOrder[]>> {
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, order_number, customer_name, customer_phone, fulfillment, pickup_store, delivery_address, freight_type, subtotal_mnt, shipping_fee_mnt, total_mnt, status, payment_method, created_at, order_items(product_name, image_url, unit_price_mnt, quantity, line_total_mnt)',
    )
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: ADMIN_ERROR };
  return { data: (data ?? []) as AdminOrder[], error: null };
}

export async function updateOrderStatus(orderId: string, status: string): Promise<ApiResult<true>> {
  const { data, error } = await supabase.from('orders').update({ status }).eq('id', orderId).select('id');
  if (error || !data || data.length === 0) return { data: null, error: ADMIN_ERROR };
  return { data: true, error: null };
}

export async function updateShippingRate(
  freightType: FreightType,
  feeMnt: number | null,
): Promise<ApiResult<true>> {
  const { data, error } = await supabase
    .from('shipping_rates')
    .update({ fee_mnt: feeMnt })
    .eq('freight_type', freightType)
    .select('freight_type');
  if (error || !data || data.length === 0) return { data: null, error: ADMIN_ERROR };
  invalidateShippingRates();
  return { data: true, error: null };
}

export async function updatePaymentSetting(key: string, value: string): Promise<ApiResult<true>> {
  const { data, error } = await supabase.from('payment_settings').update({ value }).eq('key', key).select('key');
  if (error || !data || data.length === 0) return { data: null, error: ADMIN_ERROR };
  invalidatePaymentSettings();
  return { data: true, error: null };
}

export async function fetchSupportRequests(): Promise<ApiResult<SupportRequest[]>> {
  const { data, error } = await supabase
    .from('support_requests')
    .select('id, order_number, phone, request_type, message, created_at')
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: ADMIN_ERROR };
  return { data: (data ?? []) as SupportRequest[], error: null };
}
