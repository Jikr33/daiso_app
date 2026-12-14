export type Category = string;

export type Product = {
  id: string;
  product_id: string;
  name: string;
  price: number;
  image: string | null;
  sold_out: number | null;
  categoryLargeCd: string | null;
  isNew: number | null;
  pickupAvailable: number | null;
  onlyPickup: number | null;
  deliveryPds: number | null;
  deliveryPickup: number | null;
  deliveryMass: number | null;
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
  product_id: string;
  name: string;
  image: string | null;
  unit_price_krw: number;
  unit_price_mnt: number;
  quantity: number;
  line_total_krw: number;
  line_total_mnt: number;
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
