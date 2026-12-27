-- Guest device orders (DAISO-REWRITE-01-GUEST-AUTH-ORDERS-2026-12-26).
--
-- FILE ONLY — NOT APPLIED. The Builder never writes to the production
-- database; applying this migration is an owner action.
--
-- Ports Cream's guest-order model to Daiso's RPC architecture:
--
--   1. `orders.device_id` — a server-captured guest credential. The client
--      sends a one-way device id in the `x-guest-id` header ONLY while signed
--      out; a BEFORE INSERT trigger copies it onto the row, format-validated.
--      Signed-in orders keep using the existing `user_id` owner column
--      (orders_set_owner trigger) — a guest id is never attached to them.
--   2. `get_my_orders(p_device_id, p_statuses)` — one refresh RPC for both
--      identities: signed-in users get their `user_id` orders, guests get
--      their `device_id` orders (pending included). SECURITY DEFINER because
--      anon has no direct SELECT on orders (unchanged).
--   3. `claim_guest_orders_by_device(p_device_id)` — same-device claim on
--      sign-in. Requires a real Supabase session (auth.uid()); deliberately
--      does NOT require a verified phone or email, mirroring Cream's
--      claim_guest_orders_by_device edge function.
--
-- The device id is a credential, not a secret: it is client-supplied and
-- format-validated server-side. Its power is bounded by rotation — the client
-- rotates it after every confirmed claim so a leaked id cannot re-claim
-- future guest orders.

-- ---------------------------------------------------------------------------
-- 1. Device id column
-- ---------------------------------------------------------------------------
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS device_id text;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_device_id_format CHECK (
    device_id IS NULL OR device_id ~ '^gst-[0-9a-f]{32}$'
  );
CREATE INDEX IF NOT EXISTS orders_device_id_idx ON public.orders (device_id)
  WHERE device_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. Capture the guest credential server-side at insert time
-- ---------------------------------------------------------------------------
-- PostgREST exposes request headers as the `request.headers` JSON GUC. Reading
-- the header in a trigger means the raw value never touches place_order's
-- contract, so this works with the current 8-argument place_order and any
-- future signature. Only unauthenticated inserts (user_id IS NULL) get a
-- device id, and only when the format matches — anything else is ignored.
CREATE OR REPLACE FUNCTION public.orders_capture_guest_device()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_header text;
BEGIN
  IF NEW.user_id IS NOT NULL OR NEW.device_id IS NOT NULL THEN
    RETURN NEW;
  END IF;
  BEGIN
    v_header := current_setting('request.headers', true)::json ->> 'x-guest-id';
  EXCEPTION WHEN OTHERS THEN
    v_header := NULL;
  END;
  IF v_header IS NOT NULL AND v_header ~ '^gst-[0-9a-f]{32}$' THEN
    NEW.device_id := v_header;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS orders_capture_guest_device ON public.orders;
CREATE TRIGGER orders_capture_guest_device
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_capture_guest_device();

-- ---------------------------------------------------------------------------
-- 3. get_my_orders — refresh RPC for signed-in users AND guests
-- ---------------------------------------------------------------------------
-- p_statuses NULL means "all statuses" (existence/deletion-guard check);
-- otherwise only the listed statuses (refresh of user-visible orders,
-- pending/awaiting_payment included). Guests must pass a valid device id;
-- a signed-in caller's device argument is ignored in favour of auth.uid().
CREATE OR REPLACE FUNCTION public.get_my_orders(
  p_device_id text DEFAULT NULL,
  p_statuses text[] DEFAULT NULL
)
RETURNS TABLE (
  order_number text,
  status text,
  fulfillment text,
  total_mnt integer,
  created_at timestamptz,
  order_items json
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    o.order_number,
    o.status,
    o.fulfillment,
    o.total_mnt,
    o.created_at,
    COALESCE((
      SELECT json_agg(
        json_build_object(
          'product_name',  oi.product_name,
          'image_url',     oi.image_url,
          'unit_price_mnt', oi.unit_price_mnt,
          'quantity',      oi.quantity,
          'line_total_mnt', COALESCE(oi.line_total_mnt, oi.unit_price_mnt * oi.quantity)
        ) ORDER BY oi.id
      )
      FROM public.order_items oi
      WHERE oi.order_id = o.id
    ), '[]'::json) AS order_items
  FROM public.orders o
  WHERE
    CASE
      WHEN auth.uid() IS NOT NULL THEN o.user_id = auth.uid()
      WHEN p_device_id ~ '^gst-[0-9a-f]{32}$' THEN
        o.user_id IS NULL AND o.device_id = p_device_id
      ELSE FALSE
    END
    AND (p_statuses IS NULL OR o.status = ANY (p_statuses))
  ORDER BY o.created_at DESC;
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_orders(text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_orders(text, text[]) TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. claim_guest_orders_by_device — same-device claim on sign-in
-- ---------------------------------------------------------------------------
-- Requires a real session (auth.uid()); no verified phone/email involved.
-- Only claims orders that are still unowned (user_id IS NULL), so a row that
-- already belongs to another account is never touched. Idempotent: claiming
-- twice returns 0 the second time. Returns the number of claimed orders.
CREATE OR REPLACE FUNCTION public.claim_guest_orders_by_device(
  p_device_id text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid;
  v_claimed integer := 0;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF p_device_id IS NULL OR p_device_id !~ '^gst-[0-9a-f]{32}$' THEN
    RAISE EXCEPTION 'invalid_device_id';
  END IF;

  UPDATE public.orders
  SET user_id = v_uid
  WHERE device_id = p_device_id
    AND user_id IS NULL;

  GET DIAGNOSTICS v_claimed = ROW_COUNT;
  RETURN v_claimed;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_guest_orders_by_device(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_guest_orders_by_device(text) TO authenticated;
