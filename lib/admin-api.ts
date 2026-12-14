import { supabase } from '@/lib/supabase';
import type { ApiResult } from '@/lib/api';
import type { FreightType, Fulfillment, PaymentMethod, Product, Category, SupportRequest } from '@/lib/types';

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
  order_items: { product_name_en: string; quantity: number; unit_price_mnt: number }[];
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
      'id, order_number, customer_name, customer_phone, fulfillment, pickup_store, delivery_address, freight_type, subtotal_mnt, shipping_fee_mnt, total_mnt, status, payment_method, created_at, order_items(product_name_en, quantity, unit_price_mnt)',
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

export type ProductInput = {
  name_en: string;
  name_mn: string;
  category: Category;
  price_mnt: number;
  in_stock: boolean;
  is_featured: boolean;
};

export async function createProduct(input: ProductInput): Promise<ApiResult<true>> {
  const slug = input.name_en
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const { error } = await supabase.from('products').insert({
    ...input,
    image_url: '',
    slug: `${slug}-${Date.now().toString(36)}`,
    description_en: '',
    description_mn: '',
  });
  if (error) return { data: null, error: ADMIN_ERROR };
  return { data: true, error: null };
}

export async function updateProduct(
  productId: string,
  changes: Pick<Product, 'price_mnt' | 'in_stock' | 'is_featured'>,
): Promise<ApiResult<true>> {
  const { data, error } = await supabase.from('products').update(changes).eq('id', productId).select('id');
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
  return { data: true, error: null };
}

export async function updatePaymentSetting(key: string, value: string): Promise<ApiResult<true>> {
  const { data, error } = await supabase.from('payment_settings').update({ value }).eq('key', key).select('key');
  if (error || !data || data.length === 0) return { data: null, error: ADMIN_ERROR };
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
