export type Category = 'kitchen' | 'stationery' | 'beauty' | 'home' | 'toys';

export type Product = {
  id: string;
  slug: string;
  category: Category;
  name_en: string;
  name_mn: string;
  description_en: string;
  description_mn: string;
  price_mnt: number;
  image_url: string;
  in_stock: boolean;
  is_featured: boolean;
};

export type FreightType = 'land' | 'air';

export type ShippingRate = {
  freight_type: FreightType;
  fee_mnt: number | null;
  eta_en: string;
  eta_mn: string;
};

export type Fulfillment = 'pickup' | 'delivery';

export type PaymentMethod = 'bank_transfer' | 'qpay';

export type PlacedOrder = {
  order_number: string;
  fulfillment: Fulfillment;
  freight_type: FreightType | null;
  subtotal_mnt: number;
  shipping_fee_mnt: number | null;
  total_mnt: number;
};

export type OrderItemView = {
  name_en: string;
  name_mn: string;
  unit_price_mnt: number;
  quantity: number;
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
  product_name_en: string;
  product_name_mn: string;
  unit_price_mnt: number;
  quantity: number;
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
  quantity: number;
};
