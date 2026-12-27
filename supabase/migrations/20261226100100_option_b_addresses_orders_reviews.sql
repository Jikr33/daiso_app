-- Option B normalized commerce (DAISO-B-FIX-KEY-TESTS-2026-12-26), part 2 of 2:
-- addresses (with order snapshot), variant-aware orders/order_items, reviews,
-- and place_order / lookup_order upgrades.
--
-- Matches the LIVE schema of project yabivcvdgmggncpytcjs ("Daiso Mongol"):
-- products.product_id text is the commerce key, prices are KRW bigint with an
-- exchange_rate from public.app, orders carry subtotal_krw/subtotal_mnt, and
-- order_items already has product_id text / image_url. The rewritten RPCs keep
-- the live behaviour byte-for-byte where nothing changed (validations, flags,
-- phone-digit compare, order numbers) and add variant lines + address snapshot.
--
-- place_order keeps its 7-argument call signature working (8th arg optional);
-- items without variant_id behave exactly like the live function.

CREATE TABLE IF NOT EXISTS addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text CHECK (label IS NULL OR length(trim(label)) BETWEEN 1 AND 60),
  recipient_name text NOT NULL CHECK (length(trim(recipient_name)) BETWEEN 1 AND 100),
  phone text NOT NULL CHECK (phone ~ '^\+?[0-9 -]{6,20}$'),
  address_line text NOT NULL CHECK (length(trim(address_line)) BETWEEN 5 AND 300),
  city text CHECK (city IS NULL OR length(trim(city)) BETWEEN 1 AND 80),
  district text CHECK (district IS NULL OR length(trim(district)) BETWEEN 1 AND 80),
  notes text CHECK (notes IS NULL OR length(notes) <= 300),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS addresses_user_idx ON addresses (user_id);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS address_id uuid REFERENCES addresses(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_recipient_name text CHECK (shipping_recipient_name IS NULL OR length(shipping_recipient_name) BETWEEN 1 AND 100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_phone text CHECK (shipping_phone IS NULL OR shipping_phone ~ '^\+?[0-9 -]{6,20}$');
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_address_line text CHECK (shipping_address_line IS NULL OR length(shipping_address_line) BETWEEN 5 AND 300);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_city text CHECK (shipping_city IS NULL OR length(shipping_city) <= 80);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_district text CHECK (shipping_district IS NULL OR length(shipping_district) <= 80);

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS variant_id uuid REFERENCES product_variants(id) ON DELETE SET NULL;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS variant_label text CHECK (variant_label IS NULL OR length(variant_label) BETWEEN 1 AND 120);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS variant_sku text CHECK (variant_sku IS NULL OR length(variant_sku) BETWEEN 1 AND 64);

CREATE TABLE IF NOT EXISTS reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Commerce key, same as order_items: text product_id.
  product_id text NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text CHECK (comment IS NULL OR length(comment) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, user_id)
);

CREATE INDEX IF NOT EXISTS reviews_product_idx ON reviews (product_id);

ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON addresses TO authenticated;
GRANT INSERT, UPDATE, DELETE ON addresses TO authenticated;
GRANT SELECT ON reviews TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON reviews TO authenticated;

DROP POLICY IF EXISTS "select_own_addresses" ON addresses;
CREATE POLICY "select_own_addresses" ON addresses FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_addresses" ON addresses;
CREATE POLICY "insert_own_addresses" ON addresses FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_addresses" ON addresses;
CREATE POLICY "update_own_addresses" ON addresses FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_addresses" ON addresses;
CREATE POLICY "delete_own_addresses" ON addresses FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_reviews" ON reviews;
CREATE POLICY "select_reviews" ON reviews FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "insert_own_reviews" ON reviews;
CREATE POLICY "insert_own_reviews" ON reviews FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_reviews" ON reviews;
CREATE POLICY "update_own_reviews" ON reviews FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_reviews" ON reviews;
CREATE POLICY "delete_own_reviews" ON reviews FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- place_order: variant-aware, address-snapshot aware, payment-method aware.
-- Live behaviour preserved: same 7 arguments + p_payment_method (8th arg optional);
-- KRW pricing off products.price x app.exchange_rate, sold_out/pickup/delivery flag checks,
-- phone validation, DM order numbers. p_payment_method accepts 'bank_transfer' | 'qpay' | 'google_pay'.
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS place_order(text, text, text, text, text, text, jsonb, jsonb);

CREATE OR REPLACE FUNCTION place_order(
  p_customer_name text,
  p_phone text,
  p_fulfillment text,
  p_pickup_store text,
  p_address text,
  p_freight_type text,
  p_items jsonb,
  p_options jsonb DEFAULT NULL,
  p_payment_method text DEFAULT 'bank_transfer'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_item         jsonb;
  v_line         jsonb;
  v_product      public.products%rowtype;
  v_variant      public.product_variants%rowtype;
  v_qty          integer;
  v_lines        jsonb := '[]'::jsonb;
  v_subtotal_krw bigint := 0;
  v_subtotal_mnt integer := 0;
  v_unit_krw     bigint;
  v_unit_mnt     integer;
  v_fee          integer;
  v_rate         numeric(12,4);
  v_order_id     uuid;
  v_order_number text;
  v_total_mnt    integer;
  v_address_id   uuid := NULL;
  v_ship_name    text := NULL;
  v_ship_phone   text := NULL;
  v_ship_line    text := NULL;
  v_payment_method text := coalesce(p_payment_method, 'bank_transfer');
  v_ship_city    text := NULL;
  v_ship_district text := NULL;
  v_uid          uuid := auth.uid();
BEGIN
  if char_length(btrim(coalesce(p_customer_name, ''))) not between 1 and 100 then
    raise exception 'invalid_name';
  end if;
  if coalesce(p_phone, '') !~ '^\+?[0-9 -]{6,20}$' then
    raise exception 'invalid_phone';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'invalid_items';
  end if;
  if jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'invalid_items';
  end if;

  select exchange_rate::numeric(12,4) into v_rate
  from public.app
  order by id
  limit 1;
  if v_rate is null or v_rate <= 0 then
    raise exception 'exchange_rate_unavailable';
  end if;

  if p_fulfillment = 'pickup' then
    if char_length(btrim(coalesce(p_pickup_store, ''))) not between 1 and 120 then
      raise exception 'pickup_store_required';
    end if;
  elsif p_fulfillment = 'delivery' then
    if char_length(btrim(coalesce(p_address, ''))) not between 5 and 300 then
      raise exception 'address_required';
    end if;
    if p_freight_type is null or p_freight_type not in ('land', 'air') then
      raise exception 'invalid_freight';
    end if;
    select fee_mnt into v_fee
    from public.shipping_rates
    where freight_type = p_freight_type;
    if v_fee is null then
      raise exception 'shipping_fee_unavailable';
    end if;
  else
    raise exception 'invalid_fulfillment';
  end if;

  -- Optional address snapshot (never trusts a client user_id: the address must
  -- belong to the signed-in user, and guests cannot pass an address_id).
  IF p_options IS NOT NULL THEN
    IF p_options ? 'address_id' AND p_options->>'address_id' IS NOT NULL THEN
      IF v_uid IS NULL THEN
        RAISE EXCEPTION 'address_requires_account';
      END IF;
      SELECT id INTO v_address_id
        FROM addresses
        WHERE id = (p_options->>'address_id')::uuid AND user_id = v_uid;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'address_not_found';
      END IF;
    END IF;
    v_ship_name := NULLIF(btrim(coalesce(p_options->>'recipient_name', '')), '');
    v_ship_phone := NULLIF(btrim(coalesce(p_options->>'shipping_phone', '')), '');
    v_ship_line := NULLIF(btrim(coalesce(p_options->>'address_line', '')), '');
    v_ship_city := NULLIF(btrim(coalesce(p_options->>'city', '')), '');
    v_ship_district := NULLIF(btrim(coalesce(p_options->>'district', '')), '');
  END IF;

  -- Pass 1: validate + price every line. Variant lines must be active, belong
  -- to the product, and have enough stock; NULL variant price inherits base.
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    IF v_item ->> 'product_id' IS NULL THEN
      RAISE EXCEPTION 'invalid_items';
    END IF;
    v_qty := (v_item ->> 'quantity')::integer;
    IF v_qty IS NULL OR v_qty NOT BETWEEN 1 AND 99 THEN
      RAISE EXCEPTION 'invalid_quantity';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE product_id = v_item ->> 'product_id';
    IF NOT FOUND OR v_product.price IS NULL THEN
      RAISE EXCEPTION 'product_unavailable';
    END IF;
    IF coalesce(v_product.sold_out, 0) = 1 THEN
      RAISE EXCEPTION 'product_unavailable';
    END IF;

    IF v_item ? 'variant_id' AND v_item->>'variant_id' IS NOT NULL THEN
      SELECT * INTO v_variant
      FROM public.product_variants
      WHERE id = (v_item->>'variant_id')::uuid
        AND product_id = v_product.product_id
        AND is_active;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'variant_unavailable';
      END IF;
      IF v_variant.stock < v_qty THEN
        RAISE EXCEPTION 'variant_out_of_stock';
      END IF;
      v_unit_krw := coalesce(v_variant.price_krw, v_product.price);
    ELSE
      v_unit_krw := v_product.price;
    END IF;

    IF p_fulfillment = 'pickup' THEN
      IF coalesce(v_product."pickupAvailable", 0) = 0
         AND coalesce(v_product."onlyPickup", 0) = 0 THEN
        RAISE EXCEPTION 'pickup_not_available';
      END IF;
    ELSE
      IF coalesce(v_product."onlyPickup", 0) = 1 THEN
        RAISE EXCEPTION 'pickup_only';
      END IF;
      IF coalesce(v_product."deliveryPds", 0) = 0
         AND coalesce(v_product."deliveryMass", 0) = 0
         AND coalesce(v_product."deliveryPickup", 0) = 0 THEN
        RAISE EXCEPTION 'delivery_not_available';
      END IF;
    END IF;

    v_unit_mnt := round(v_unit_krw * v_rate)::integer;
    v_subtotal_krw := v_subtotal_krw + (v_unit_krw * v_qty);
    v_subtotal_mnt := v_subtotal_mnt + (v_unit_mnt * v_qty);

    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',   v_product.product_id,
      'variant_id',   CASE WHEN v_item ? 'variant_id' AND v_item->>'variant_id' IS NOT NULL
                           THEN (v_item->>'variant_id')::uuid END,
      'variant_label', CASE WHEN v_item ? 'variant_id' AND v_item->>'variant_id' IS NOT NULL
                           THEN concat_ws(' / ',
                             NULLIF(btrim(coalesce(v_variant.size, '')), ''),
                             NULLIF(btrim(coalesce(v_variant.color_en, '')), ''))
                      END,
      'variant_sku',  CASE WHEN v_item ? 'variant_id' AND v_item->>'variant_id' IS NOT NULL
                           THEN v_variant.sku END,
      'name',         v_product.name,
      'image',        coalesce(v_variant.image_url, nullif(v_product.image, '')),
      'price_krw',    v_unit_krw,
      'price_mnt',    v_unit_mnt,
      'qty',          v_qty
    ));
  END LOOP;

  v_total_mnt := v_subtotal_mnt + coalesce(v_fee, 0);
  v_order_number := 'DM'
    || to_char(now() at time zone 'Asia/Ulaanbaatar', 'YYMMDD')
    || '-' || upper(left(md5(gen_random_uuid()::text), 6));

  INSERT INTO public.orders (
    order_number, customer_name, customer_phone, fulfillment,
    pickup_store, delivery_address, freight_type,
    exchange_rate, subtotal_krw, subtotal_mnt, shipping_fee_mnt, total_mnt,
    payment_method, address_id, shipping_recipient_name, shipping_phone,
    shipping_address_line, shipping_city, shipping_district
  ) VALUES (
    v_order_number,
    btrim(p_customer_name),
    btrim(p_phone),
    p_fulfillment,
    CASE WHEN p_fulfillment = 'pickup' THEN btrim(p_pickup_store) END,
    CASE WHEN p_fulfillment = 'delivery' THEN btrim(p_address) END,
    CASE WHEN p_fulfillment = 'delivery' THEN p_freight_type END,
    v_rate, v_subtotal_krw, v_subtotal_mnt,
    CASE WHEN p_fulfillment = 'delivery' THEN v_fee END,
    v_total_mnt,
    p_payment_method,
    v_address_id, v_ship_name, v_ship_phone, v_ship_line, v_ship_city, v_ship_district
  )
  RETURNING id INTO v_order_id;

  -- Pass 2: write lines; variant lines decrement stock and snapshot themselves.
  FOR v_line IN SELECT * FROM jsonb_array_elements(v_lines) LOOP
    IF v_line ? 'variant_id' AND v_line->>'variant_id' IS NOT NULL THEN
      UPDATE public.product_variants
        SET stock = stock - (v_line->>'qty')::integer
        WHERE id = (v_line->>'variant_id')::uuid;
    END IF;

    INSERT INTO public.order_items (
      order_id, product_id, variant_id, product_name, image_url,
      unit_price_krw, unit_price_mnt, quantity,
      variant_label, variant_sku
    ) VALUES (
      v_order_id,
      v_line ->> 'product_id',
      (v_line->>'variant_id')::uuid,
      v_line ->> 'name',
      v_line ->> 'image',
      (v_line ->> 'price_krw')::bigint,
      (v_line ->> 'price_mnt')::integer,
      (v_line ->> 'qty')::smallint,
      v_line ->> 'variant_label',
      v_line ->> 'variant_sku'
    );
  END LOOP;

  RETURN jsonb_build_object(
    'order_number', v_order_number,
    'status', 'awaiting_payment',
    'fulfillment', p_fulfillment,
    'exchange_rate', v_rate,
    'subtotal_krw', v_subtotal_krw,
    'subtotal_mnt', v_subtotal_mnt,
    'shipping_fee_mnt', CASE WHEN p_fulfillment = 'delivery' THEN v_fee END,
    'total_mnt', v_total_mnt
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION place_order(text, text, text, text, text, text, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION place_order(text, text, text, text, text, text, jsonb, jsonb) TO anon, authenticated;

-- lookup_order: live output shape preserved, plus the variant snapshot per item
-- (nulls on legacy rows) and the normalized shipping address.
DROP FUNCTION IF EXISTS lookup_order(text, text);
CREATE OR REPLACE FUNCTION lookup_order(p_order_number text, p_phone text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT jsonb_build_object(
    'order_number', o.order_number,
    'status', o.status,
    'fulfillment', o.fulfillment,
    'pickup_store', o.pickup_store,
    'delivery_address', o.delivery_address,
    'freight_type', o.freight_type,
    'exchange_rate', o.exchange_rate,
    'subtotal_krw', o.subtotal_krw,
    'subtotal_mnt', o.subtotal_mnt,
    'shipping_fee_mnt', o.shipping_fee_mnt,
    'total_mnt', o.total_mnt,
    'payment_method', o.payment_method,
    'shipping_address_line', o.shipping_address_line,
    'shipping_city', o.shipping_city,
    'shipping_district', o.shipping_district,
    'created_at', o.created_at,
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'product_id', i.product_id,
        'name', i.product_name,
        'image', i.image_url,
        'unit_price_krw', i.unit_price_krw,
        'unit_price_mnt', i.unit_price_mnt,
        'quantity', i.quantity,
        'line_total_krw', i.line_total_krw,
        'line_total_mnt', i.line_total_mnt,
        'variant_label', i.variant_label,
        'variant_sku', i.variant_sku
      ) ORDER BY i.product_name)
      FROM public.order_items i WHERE i.order_id = o.id
    ), '[]'::jsonb)
  )
  FROM public.orders o
  WHERE o.order_number = p_order_number
    AND regexp_replace(o.customer_phone, '[^0-9]', '', 'g')
        = regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
$$;

REVOKE EXECUTE ON FUNCTION lookup_order(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION lookup_order(text, text) TO anon, authenticated;
