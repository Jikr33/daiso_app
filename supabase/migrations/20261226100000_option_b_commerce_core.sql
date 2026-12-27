-- Option B normalized commerce (DAISO-B-FIX-KEY-TESTS-2026-12-26), part 1 of 2:
-- brands, product variants, product images.
--
-- Key decision (from live schema inspection of project yabivcvdgmggncpytcjs,
-- "Daiso Mongol"): public.products carries BOTH id uuid (PK, default
-- gen_random_uuid()) AND product_id text (UNIQUE NOT NULL), but every commerce
-- relation and RPC keys on product_id text: order_items.product_id is a text FK
-- to products(product_id) and place_order looks rows up by product_id. The
-- variant key therefore follows the commerce key: product_id text.
--
-- Design rules:
-- - Strictly additive: no table is dropped or renamed, no existing column is
--   rewritten, so existing data and the deployed app keep working.
-- - products keeps price (KRW bigint) as the base price; variants are optional
--   refinements (a product without variants sells exactly as before).
-- - Variant price is price_krw and nullable on purpose: NULL means "inherit the
--   product base price", matching the live KRW + exchange_rate money model.
-- - Color labels stay bilingual (color_en / color_mn) per the app i18n.

-- Fail loudly and early if the live products shape changed (the commerce key
-- must exist and be unique for the FK below to be valid).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'product_id'
      AND udt_name = 'text'
  ) THEN
    RAISE EXCEPTION 'option_b_precondition_failed: public.products.product_id (text) not found';
  END IF;
  IF NOT EXISTS (
    -- Uniqueness may be enforced by a UNIQUE constraint or a bare UNIQUE
    -- index; both satisfy the FK below (live prod uses a unique index).
    SELECT 1 FROM pg_index i
    JOIN pg_class t ON t.oid = i.indrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = i.indkey[0]
    WHERE n.nspname = 'public' AND t.relname = 'products'
      AND i.indisunique AND i.indnkeyatts = 1 AND a.attname = 'product_id'
  ) THEN
    RAISE EXCEPTION 'option_b_precondition_failed: public.products.product_id is not UNIQUE';
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_en text NOT NULL CHECK (length(trim(name_en)) BETWEEN 1 AND 100),
  name_mn text NOT NULL CHECK (length(trim(name_mn)) BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS brand_id uuid REFERENCES brands(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS products_brand_idx ON products (brand_id);

CREATE TABLE IF NOT EXISTS product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Commerce key: same text product_id the app cart and order_items use.
  product_id text NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
  sku text UNIQUE CHECK (sku IS NULL OR length(trim(sku)) BETWEEN 1 AND 64),
  size text CHECK (size IS NULL OR length(trim(size)) BETWEEN 1 AND 40),
  color_en text CHECK (color_en IS NULL OR length(trim(color_en)) BETWEEN 1 AND 60),
  color_mn text CHECK (color_mn IS NULL OR length(trim(color_mn)) BETWEEN 1 AND 60),
  price_krw bigint CHECK (price_krw IS NULL OR price_krw >= 0),
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- At least one distinguishing attribute or a sku is required.
  CHECK (sku IS NOT NULL OR size IS NOT NULL OR color_en IS NOT NULL OR color_mn IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS product_variants_product_idx ON product_variants (product_id);
CREATE INDEX IF NOT EXISTS product_variants_active_idx ON product_variants (product_id, is_active);

CREATE TABLE IF NOT EXISTS product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id text NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
  url text NOT NULL CHECK (length(trim(url)) BETWEEN 1 AND 2048),
  alt_en text CHECK (alt_en IS NULL OR length(alt_en) <= 200),
  alt_mn text CHECK (alt_mn IS NULL OR length(alt_mn) <= 200),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_images_product_idx ON product_images (product_id, sort_order);

ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON brands TO anon, authenticated;
GRANT SELECT ON product_variants TO anon, authenticated;
GRANT SELECT ON product_images TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_brands" ON brands;
CREATE POLICY "anon_select_brands" ON brands FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_product_variants" ON product_variants;
CREATE POLICY "anon_select_product_variants" ON product_variants FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_product_images" ON product_images;
CREATE POLICY "anon_select_product_images" ON product_images FOR SELECT
  TO anon, authenticated USING (true);
