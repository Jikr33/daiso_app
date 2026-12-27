export type Category = string;

export type Product = {
  id: string;
  product_id: string;
  name: string;
  price: number;
  image: string | null;
  sold_out: number | null;
  /** Server stock count; null/missing = unknown (available), 0 = sold out. */
  quantity: number | null;
  categoryLargeCd: string | null;
  isNew: number | null;
  pickupAvailable: number | null;
  onlyPickup: number | null;
  deliveryPds: number | null;
  deliveryPickup: number | null;
  deliveryMass: number | null;
};

export type FreightType = 'land' | 'air' | 'express_land';

export type ShippingRate = {
  freight_type: FreightType;
  fee_mnt: number | null;
  eta_en: string;
  eta_mn: string;
};

export type Fulfillment = 'pickup' | 'delivery';

export type PaymentMethod = 'bank_transfer' | 'qpay' | 'google_pay';

export type PlacedOrder = {
  order_number: string;
  fulfillment: Fulfillment;
  freight_type: FreightType | null;
  subtotal_mnt: number;
  shipping_fee_mnt: number | null;
  total_mnt: number;
};

export type OrderItemView = {
  product_id: string;
  name: string;
  image: string | null;
  unit_price_krw: number;
  unit_price_mnt: number;
  quantity: number;
  line_total_krw: number;
  line_total_mnt: number;
  /** Option B variant snapshot; null on legacy order rows. */
  variant_label?: string | null;
  variant_sku?: string | null;
};

export type OrderDetails = {
  order_number: string;
  status: string;
  fulfillment: Fulfillment;
  freight_type: FreightType | null;
  pickup_store: string | null;
  delivery_address: string | null;
  subtotal_mnt: number;
  shipping_fee_mnt: number | null;
  total_mnt: number;
  created_at: string;
  items: OrderItemView[];
};

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  contact_email: string | null;
};

export type MyOrderItem = {
  product_name: string;
  image_url: string | null;
  unit_price_mnt: number;
  quantity: number;
  line_total_mnt: number;
  /** Option B variant snapshot; null/absent on legacy order rows. */
  variant_label?: string | null;
  variant_sku?: string | null;
};

export type MyOrder = {
  order_number: string;
  status: string;
  fulfillment: Fulfillment;
  total_mnt: number;
  created_at: string;
  order_items: MyOrderItem[];
};

export type SupportRequest = {
  id: string;
  order_number: string | null;
  phone: string;
  request_type: 'cancel' | 'return' | 'other';
  message: string;
  created_at: string;
};

export type CartItem = {
  productId: string;
  /** Option B: chosen variant, when the product core defines one. */
  variantId?: string | null;
  quantity: number;
};

// ---------------------------------------------------------------------------
// Option B normalized commerce (DAISO-OPTION-B-NORMALIZED-2026-12-26).
// These mirror supabase/migrations/20261226100000_option_b_commerce_core.sql
// and 20261226100100_option_b_addresses_orders_reviews.sql.
// ---------------------------------------------------------------------------

export type Brand = {
  id: string;
  slug: string;
  name_en: string;
  name_mn: string;
};

export type ProductVariant = {
  id: string;
  /** Commerce key: the same text product_id the cart and order_items use. */
  product_id: string;
  sku: string | null;
  size: string | null;
  color_en: string | null;
  color_mn: string | null;
  /** KRW; null means "inherit the product base price" (money: price x rate). */
  price_krw: number | null;
  stock: number;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
};

export type ProductImage = {
  id: string;
  product_id: string;
  url: string;
  alt_en: string | null;
  alt_mn: string | null;
  sort_order: number;
};

export type Address = {
  id: string;
  label: string | null;
  recipient_name: string;
  phone: string;
  address_line: string;
  city: string | null;
  district: string | null;
  notes: string | null;
  is_default: boolean;
};

export type AddressInput = {
  label: string | null;
  recipient_name: string;
  phone: string;
  address_line: string;
  city: string | null;
  district: string | null;
  notes: string | null;
  is_default: boolean;
};

export type Review = {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};
