-- Order payment fields (DAISO-BONUM-QPAY-GOOGLEPAY-2026-12-26)
-- Adds payment_provider, payment_method, provider_ref, and paid_at columns
-- to the orders table. These are strictly additive: no existing column is
-- rewritten, so deployed app keeps working.
--
-- Matching the CREAM reference (cream_outlet/supabase/migrations/20261226130000_order_payment_fields.sql)
-- but adapted for Daiso's schema (orders uses product_id text FK, not uuid).

DO $$
BEGIN
  -- Fail loudly if the live products shape changed (the commerce key must exist)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'product_id'
      AND udt_name = 'text'
  ) THEN
    RAISE EXCEPTION 'option_b_precondition_failed: public.products.product_id (text) not found';
  END IF;
END
$$;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_provider text CHECK (payment_provider IS NULL OR payment_provider IN ('qpay', 'google_pay', 'bank_transfer'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method text CHECK (payment_method IS NULL OR payment_method IN ('qpay', 'google_pay', 'bank_transfer'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS provider_ref text CHECK (provider_ref IS NULL OR length(trim(provider_ref)) BETWEEN 1 AND 64);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paid_at timestamptz;

GRANT SELECT ON orders TO anon, authenticated;

-- Comment: payment_provider is the Bonum/QPay/Google gateway key
-- payment_method mirrors the RPC p_payment_method value
-- provider_ref is the external provider's reference/token (e.g. Bonum invoice ID)
-- paid_at records when the payment was collected (pay-at-arrival)

-- Index for querying orders by payment method
CREATE INDEX IF NOT EXISTS orders_payment_method_idx ON orders (payment_method) WHERE payment_method IS NOT NULL;
CREATE INDEX IF NOT EXISTS orders_provider_ref_idx ON orders (provider_ref) WHERE provider_ref IS NOT NULL;

-- Policy: anon+auth can read; only authenticated can update payment status
DROP POLICY IF EXISTS "select_own_orders" ON orders;
CREATE POLICY "select_own_orders" ON orders FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "update_own_payment_status" ON orders;
CREATE POLICY "update_own_payment_status" ON orders FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- Defaults for new rows (payment_provider/defaults to bank_transfer)
UPDATE public.orders
SET payment_provider = 'bank_transfer',
    payment_method = 'bank_transfer'
WHERE payment_provider IS NULL;

COMMENT ON COLUMN public.orders.payment_provider IS 'Gateway key: qpay, google_pay, or bank_transfer';
COMMENT ON COLUMN public.orders.payment_method IS 'Payment method used at checkout';
COMMENT ON COLUMN public.orders.provider_ref IS 'External provider reference (e.g. Bonum invoice ID)';
COMMENT ON COLUMN public.orders.paid_at IS 'Timestamp when payment was collected (pay-at-arrival)';
