/*
# Customer accounts, payment details, payment reporting, and admin access

Plain-English summary
This migration adds customer accounts with a profile for each person, links new orders to the account that placed them, lets customers see their own orders, adds the bank and QPay details shown at payment, lets a customer report that they have paid, and gives the store owner a private admin role for managing orders, products, shipping fees, payment details, and support requests.

1. New Tables
- `profiles`: one row per customer account with full name and phone number. Linked to the sign-in account.
- `payment_settings`: key/value store for bank and QPay payment details shown on the payment page. Starts empty.
- `admins`: email addresses allowed to use the admin area.

2. Modified Tables
- `orders`: adds `user_id` (the account that placed the order, empty for guest orders) and `payment_method` (bank transfer or QPay). A trigger fills `user_id` automatically from the signed-in account.

3. New Functions
- `report_payment`: lets a customer mark their order as paid. Requires the order number and the phone number used to order.
- `is_admin`: returns true when the signed-in email is on the admins list.

4. Security
- Row level security is enabled on every new table.
- Customers can read and create only their own profile, and read only their own orders and order items.
- Payment settings are readable by everyone, and editable only by admins.
- Admins can read all orders, order items, and support requests, update order status, edit products, shipping rates, and payment settings.
- `is_admin` is hidden from anonymous visitors.

5. Important notes
- Guest orders keep working exactly as before.
- Phone-only accounts have no email address, so they cannot use email password reset.
- Admin access starts empty; add the owner's email to the admins list to enable the admin area.
*/

ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method text CHECK (payment_method IS NULL OR payment_method IN ('bank_transfer', 'qpay'));
CREATE INDEX IF NOT EXISTS orders_user_id_idx ON orders (user_id);

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '' CHECK (length(full_name) <= 100),
  phone text CHECK (phone IS NULL OR length(phone) BETWEEN 6 AND 20),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON profiles TO authenticated;

DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile" ON profiles FOR SELECT
  TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION set_order_owner()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS NULL THEN
    NEW.user_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS orders_set_owner ON orders;
CREATE TRIGGER orders_set_owner BEFORE INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION set_order_owner();

GRANT SELECT ON orders, order_items TO authenticated;

DROP POLICY IF EXISTS "select_own_orders" ON orders;
CREATE POLICY "select_own_orders" ON orders FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_order_items" ON order_items;
CREATE POLICY "select_own_order_items" ON order_items FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM orders o WHERE o.id = order_items.order_id AND o.user_id = auth.uid())
  );

CREATE TABLE IF NOT EXISTS payment_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT ''
);

ALTER TABLE payment_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON payment_settings TO anon, authenticated;

INSERT INTO payment_settings (key, value) VALUES
  ('bank_name', ''),
  ('bank_account_number', ''),
  ('bank_account_holder', ''),
  ('qpay_instructions', ''),
  ('google_pay_merchant_id', ''),
  ('google_pay_currency_code', ''),
  ('google_pay_placeholder_mode', 'test')
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS "anon_select_payment_settings" ON payment_settings;
CREATE POLICY "anon_select_payment_settings" ON payment_settings FOR SELECT
  TO anon, authenticated USING (true);

CREATE TABLE IF NOT EXISTS admins (
  email text PRIMARY KEY CHECK (email = lower(email))
);

ALTER TABLE admins ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM admins WHERE email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

REVOKE EXECUTE ON FUNCTION is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;

DROP POLICY IF EXISTS "admin_select_orders" ON orders;
CREATE POLICY "admin_select_orders" ON orders FOR SELECT
  TO authenticated USING (is_admin());

DROP POLICY IF EXISTS "admin_update_orders" ON orders;
CREATE POLICY "admin_update_orders" ON orders FOR UPDATE
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

GRANT UPDATE (status) ON orders TO authenticated;

DROP POLICY IF EXISTS "admin_select_order_items" ON order_items;
CREATE POLICY "admin_select_order_items" ON order_items FOR SELECT
  TO authenticated USING (is_admin());

GRANT SELECT ON support_requests TO authenticated;

DROP POLICY IF EXISTS "admin_select_support_requests" ON support_requests;
CREATE POLICY "admin_select_support_requests" ON support_requests FOR SELECT
  TO authenticated USING (is_admin());

GRANT INSERT, UPDATE ON products TO authenticated;

DROP POLICY IF EXISTS "admin_insert_products" ON products;
CREATE POLICY "admin_insert_products" ON products FOR INSERT
  TO authenticated WITH CHECK (is_admin());

DROP POLICY IF EXISTS "admin_update_products" ON products;
CREATE POLICY "admin_update_products" ON products FOR UPDATE
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

GRANT UPDATE (fee_mnt, eta_en, eta_mn) ON shipping_rates TO authenticated;

DROP POLICY IF EXISTS "admin_update_shipping_rates" ON shipping_rates;
CREATE POLICY "admin_update_shipping_rates" ON shipping_rates FOR UPDATE
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

GRANT UPDATE (value) ON payment_settings TO authenticated;

DROP POLICY IF EXISTS "admin_update_payment_settings" ON payment_settings;
CREATE POLICY "admin_update_payment_settings" ON payment_settings FOR UPDATE
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

CREATE OR REPLACE FUNCTION report_payment(p_order_number text, p_phone text, p_method text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order orders%ROWTYPE;
BEGIN
  IF p_method NOT IN ('bank_transfer', 'qpay') THEN
    RAISE EXCEPTION 'invalid_payment_method';
  END IF;

  SELECT * INTO v_order FROM orders WHERE order_number = p_order_number;
  IF NOT FOUND
     OR regexp_replace(v_order.customer_phone, '[^0-9]', '', 'g')
        <> regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g') THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  IF v_order.status = 'awaiting_payment' THEN
    UPDATE orders SET status = 'payment_reported', payment_method = p_method WHERE id = v_order.id;
  END IF;

  RETURN jsonb_build_object('order_number', v_order.order_number, 'status', 'payment_reported');
END;
$$;

REVOKE EXECUTE ON FUNCTION report_payment(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION report_payment(text, text, text) TO anon, authenticated;
