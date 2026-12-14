/*
# Create catalog, shipping rates, orders, and support requests

Plain-English summary
This migration sets up the store's data: the product catalog (with English and Mongolian text and prices in MNT), shipping rates for land and air freight, guest orders, and support requests for cancellations and returns. It also adds two secure functions the app calls to place an order and to look up an order.

1. New Tables
- `products`: catalog items with English and Mongolian names and descriptions, category, price in MNT, image, stock flag, and featured flag.
- `shipping_rates`: one row each for land and air freight with a fee (empty until decided) and delivery time text in both languages.
- `orders`: guest orders with customer name, phone, pickup or delivery details, freight type, amounts, and status.
- `order_items`: the products in each order, with a copy of the name and price at the time of purchase.
- `support_requests`: messages from customers asking for a cancellation, return, or other help.

2. Seed data
- 11 sample products across five categories, and two shipping rate rows with no fee set yet.

3. Security
- Row level security is enabled on every table.
- Products and shipping rates are readable by anyone (public catalog).
- Support requests can be submitted by anyone but cannot be read back through the app.
- Orders and order items have no direct access for the app. They are only written and read through the two functions below.
- `place_order` and `lookup_order` run with elevated rights but validate every input, calculate prices on the server, and only return an order when both the order number and phone number match.

4. Important notes
- Shipping fees stay empty until they are decided; orders with a freight type are saved with the shipping fee unset and the total equal to the items total.
- Order status starts as "awaiting_payment". A payment provider is not connected yet.
*/

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  category text NOT NULL CHECK (category IN ('kitchen', 'stationery', 'beauty', 'home', 'toys')),
  name_en text NOT NULL,
  name_mn text NOT NULL,
  description_en text NOT NULL DEFAULT '',
  description_mn text NOT NULL DEFAULT '',
  price_mnt integer NOT NULL CHECK (price_mnt >= 0),
  image_url text NOT NULL,
  in_stock boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_category_idx ON products (category);

CREATE TABLE IF NOT EXISTS shipping_rates (
  freight_type text PRIMARY KEY CHECK (freight_type IN ('land', 'air')),
  fee_mnt integer CHECK (fee_mnt IS NULL OR fee_mnt >= 0),
  eta_en text NOT NULL DEFAULT 'To be confirmed',
  eta_mn text NOT NULL DEFAULT 'Тодорхойлогдоогүй',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  customer_name text NOT NULL CHECK (length(trim(customer_name)) BETWEEN 1 AND 100),
  customer_phone text NOT NULL CHECK (length(customer_phone) BETWEEN 6 AND 20),
  fulfillment text NOT NULL CHECK (fulfillment IN ('pickup', 'delivery')),
  pickup_store text,
  delivery_address text,
  freight_type text CHECK (freight_type IN ('land', 'air')),
  subtotal_mnt integer NOT NULL CHECK (subtotal_mnt >= 0),
  shipping_fee_mnt integer CHECK (shipping_fee_mnt IS NULL OR shipping_fee_mnt >= 0),
  total_mnt integer NOT NULL CHECK (total_mnt >= 0),
  status text NOT NULL DEFAULT 'awaiting_payment',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (fulfillment = 'pickup' AND pickup_store IS NOT NULL AND freight_type IS NULL)
    OR (fulfillment = 'delivery' AND delivery_address IS NOT NULL AND freight_type IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS orders_order_number_idx ON orders (order_number);

CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  product_name_en text NOT NULL,
  product_name_mn text NOT NULL,
  unit_price_mnt integer NOT NULL CHECK (unit_price_mnt >= 0),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99)
);

CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items (order_id);

CREATE TABLE IF NOT EXISTS support_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text CHECK (order_number IS NULL OR length(order_number) <= 40),
  phone text NOT NULL CHECK (length(phone) BETWEEN 6 AND 20),
  request_type text NOT NULL CHECK (request_type IN ('cancel', 'return', 'other')),
  message text NOT NULL CHECK (length(trim(message)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipping_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_requests ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON products TO anon, authenticated;
GRANT SELECT ON shipping_rates TO anon, authenticated;
GRANT INSERT ON support_requests TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_products" ON products;
CREATE POLICY "anon_select_products" ON products FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_shipping_rates" ON shipping_rates;
CREATE POLICY "anon_select_shipping_rates" ON shipping_rates FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_support_requests" ON support_requests;
CREATE POLICY "anon_insert_support_requests" ON support_requests FOR INSERT
  TO anon, authenticated WITH CHECK (true);

INSERT INTO shipping_rates (freight_type, fee_mnt) VALUES
  ('land', NULL),
  ('air', NULL)
ON CONFLICT (freight_type) DO NOTHING;

INSERT INTO products (id, slug, category, name_en, name_mn, description_en, description_mn, price_mnt, image_url, is_featured) VALUES
  ('00000000-0000-0000-0000-000000000101', 'stacking-ceramic-bowls', 'kitchen', 'Stacking Ceramic Bowl Set', 'Цаглагдсан керамик аяганы багц', 'Three stackable ceramic bowls for everyday meals.', 'Өдөр тутмын хоолонд зориулсан, бие биендээ багтдаг гурван керамик аяга.', 8900, '', true),
  ('00000000-0000-0000-0000-000000000102', 'vintage-cutlery-set', 'kitchen', 'Vintage Cutlery Set', 'Ретро халбага, хутганы багц', 'Classic-style forks, spoons and knives for daily use.', 'Өдөр тутмын хэрэглээнд зориулсан сонгодог загварын сэрээ, халбага, хутга.', 12500, '', false),
  ('00000000-0000-0000-0000-000000000103', 'ceramic-latte-mug', 'kitchen', 'Ceramic Latte Mug', 'Керамик кофены аяга', 'A glossy ceramic mug with room for a generous latte.', 'Том кофе багтах, гялгар керамик аяга.', 5900, '', false),
  ('00000000-0000-0000-0000-000000000104', 'pastel-notebook', 'stationery', 'Pastel Notebook', 'Пастель тэмдэглэлийн дэвтэр', 'A5 notebook with smooth pages for notes and planning.', 'Тэмдэглэл, төлөвлөгөөнд зориулсан A5 хэмжээтэй, гөлгөр хуудастай дэвтэр.', 3500, '', true),
  ('00000000-0000-0000-0000-000000000105', 'gel-pen-set', 'stationery', 'Gel Pen Set', 'Гель үзгийн багц', 'Smooth-writing gel pens in six colors.', 'Зургаан өнгийн, тод бичдэг гель үзгийн багц.', 4900, '', false),
  ('00000000-0000-0000-0000-000000000106', 'pump-bottle-set', 'beauty', 'Pump Bottle Set', 'Шахуурга шилний багц', 'Refillable pump bottles for lotion and toner.', 'Лосьон, тонерт зориулсан дахин дүүргэх боломжтой шахуурга шилнүүд.', 6900, '', false),
  ('00000000-0000-0000-0000-000000000107', 'skincare-essentials-trio', 'beauty', 'Skincare Essentials Trio', 'Арьс арчилгааны гурван бүтээгдэхүүн', 'A simple cleanser, toner and moisturizer set.', 'Энгийн угаагч, тонер, чийгшүүлэгчийн багц.', 15900, '', true),
  ('00000000-0000-0000-0000-000000000108', 'woven-storage-basket', 'home', 'Woven Storage Basket', 'Сүлжмэл сагс', 'Sturdy woven basket for towels, toys and small items.', 'Алчуур, тоглоом, жижиг эд зүйлд зориулсан бат бөх сүлжмэл сагс.', 7500, '', true),
  ('00000000-0000-0000-0000-000000000109', 'orange-plastic-basket', 'home', 'Orange Plastic Basket', 'Улбар шар сагс', 'Lightweight plastic basket for desks and shelves.', 'Ширээ, тавиурт зориулсан хөнгөн хуванцар сагс.', 4200, '', false),
  ('00000000-0000-0000-0000-000000000110', 'plush-bear', 'toys', 'Plush Bear', 'Плюш баавгай', 'Soft plush bear, a cuddly gift for all ages.', 'Бүх насны хүүхдэд зориулсан зөөлөн плюш баавгай.', 9900, '', false),
  ('00000000-0000-0000-0000-000000000111', 'soft-plush-friend', 'toys', 'Soft Plush Friend', 'Зөөлөн плюш найз', 'A huggable plush friend for playtime and naps.', 'Тоглоом, унтахад тохиромжтой, тэврэхэд зөөлөн плюш найз.', 8400, '', false)
ON CONFLICT (id) DO NOTHING;

DROP FUNCTION IF EXISTS place_order(text, text, text, text, text, text, jsonb);

CREATE OR REPLACE FUNCTION place_order(
  p_customer_name text,
  p_phone text,
  p_fulfillment text,
  p_pickup_store text,
  p_address text,
  p_freight_type text,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item jsonb;
  v_product products%ROWTYPE;
  v_qty integer;
  v_subtotal integer := 0;
  v_fee integer := NULL;
  v_freight text := NULL;
  v_order_id uuid;
  v_order_number text;
BEGIN
  IF length(trim(coalesce(p_customer_name, ''))) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'invalid_name';
  END IF;

  IF coalesce(p_phone, '') !~ '^\+?[0-9 -]{6,20}$' THEN
    RAISE EXCEPTION 'invalid_phone';
  END IF;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'invalid_items';
  END IF;

  IF p_fulfillment = 'pickup' THEN
    IF length(trim(coalesce(p_pickup_store, ''))) = 0 THEN
      RAISE EXCEPTION 'pickup_store_required';
    END IF;
  ELSIF p_fulfillment = 'delivery' THEN
    IF length(trim(coalesce(p_address, ''))) NOT BETWEEN 5 AND 300 THEN
      RAISE EXCEPTION 'address_required';
    END IF;
    IF p_freight_type NOT IN ('land', 'air') THEN
      RAISE EXCEPTION 'invalid_freight';
    END IF;
    v_freight := p_freight_type;
    SELECT fee_mnt INTO v_fee FROM shipping_rates WHERE freight_type = v_freight;
  ELSE
    RAISE EXCEPTION 'invalid_fulfillment';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_item->>'quantity')::integer;
    IF v_qty IS NULL OR v_qty NOT BETWEEN 1 AND 99 THEN
      RAISE EXCEPTION 'invalid_quantity';
    END IF;

    SELECT * INTO v_product FROM products
      WHERE id = (v_item->>'product_id')::uuid AND in_stock;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'product_unavailable';
    END IF;

    v_subtotal := v_subtotal + v_product.price_mnt * v_qty;
  END LOOP;

  v_order_number := 'DM' || to_char(now() AT TIME ZONE 'Asia/Ulaanbaatar', 'YYMMDD')
    || '-' || upper(left(md5(gen_random_uuid()::text), 6));

  INSERT INTO orders (
    order_number, customer_name, customer_phone, fulfillment, pickup_store,
    delivery_address, freight_type, subtotal_mnt, shipping_fee_mnt, total_mnt
  ) VALUES (
    v_order_number,
    trim(p_customer_name),
    trim(p_phone),
    p_fulfillment,
    CASE WHEN p_fulfillment = 'pickup' THEN trim(p_pickup_store) END,
    CASE WHEN p_fulfillment = 'delivery' THEN trim(p_address) END,
    v_freight,
    v_subtotal,
    v_fee,
    v_subtotal + coalesce(v_fee, 0)
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_item->>'quantity')::integer;
    SELECT * INTO v_product FROM products WHERE id = (v_item->>'product_id')::uuid;

    INSERT INTO order_items (
      order_id, product_id, product_name_en, product_name_mn, unit_price_mnt, quantity
    ) VALUES (
      v_order_id, v_product.id, v_product.name_en, v_product.name_mn, v_product.price_mnt, v_qty
    );
  END LOOP;

  RETURN jsonb_build_object(
    'order_number', v_order_number,
    'fulfillment', p_fulfillment,
    'freight_type', v_freight,
    'subtotal_mnt', v_subtotal,
    'shipping_fee_mnt', v_fee,
    'total_mnt', v_subtotal + coalesce(v_fee, 0)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION place_order(text, text, text, text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION place_order(text, text, text, text, text, text, jsonb) TO anon, authenticated;

CREATE OR REPLACE FUNCTION lookup_order(p_order_number text, p_phone text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'order_number', o.order_number,
    'status', o.status,
    'fulfillment', o.fulfillment,
    'freight_type', o.freight_type,
    'pickup_store', o.pickup_store,
    'delivery_address', o.delivery_address,
    'subtotal_mnt', o.subtotal_mnt,
    'shipping_fee_mnt', o.shipping_fee_mnt,
    'total_mnt', o.total_mnt,
    'created_at', o.created_at,
    'items', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'name_en', i.product_name_en,
        'name_mn', i.product_name_mn,
        'unit_price_mnt', i.unit_price_mnt,
        'quantity', i.quantity
      ) ORDER BY i.product_name_en), '[]'::jsonb)
      FROM order_items i WHERE i.order_id = o.id
    )
  )
  FROM orders o
  WHERE o.order_number = p_order_number AND o.customer_phone = p_phone;
$$;

REVOKE EXECUTE ON FUNCTION lookup_order(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION lookup_order(text, text) TO anon, authenticated;
