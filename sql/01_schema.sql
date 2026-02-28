-- ================================================================
-- OUMI BAND — Agent Management Platform
-- File: 01_schema.sql
-- Run this first in Supabase SQL Editor
-- ================================================================

-- EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------
-- SEQUENCES
-- ----------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS order_seq START WITH 1000;
CREATE SEQUENCE IF NOT EXISTS referral_seq START WITH 1;

-- ================================================================
-- TABLE 1: PROFILES
-- Extends auth.users — multi-tier agent hierarchy
-- ================================================================
CREATE TABLE profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name       TEXT NOT NULL,
  phone           TEXT UNIQUE,
  email           TEXT UNIQUE NOT NULL,
  avatar_url      TEXT,
  agent_rank      TEXT NOT NULL DEFAULT 'member'
                  CHECK (agent_rank IN ('admin','platinum','gold','silver','bronze','member')),
  referral_code   TEXT UNIQUE NOT NULL
                  DEFAULT upper(substr(encode(gen_random_bytes(4),'hex'),1,8)),
  parent_id       UUID REFERENCES profiles(id) ON DELETE SET NULL,
  points          INT NOT NULL DEFAULT 0 CHECK (points >= 0),
  wallet_balance  NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_sales     NUMERIC(14,2) NOT NULL DEFAULT 0,
  agent_card_url  TEXT,
  bank_name       TEXT,
  bank_account    TEXT,
  bank_account_name TEXT,
  line_id         TEXT,
  address         TEXT,
  province        TEXT,
  country         TEXT DEFAULT 'LA',
  is_active       BOOLEAN NOT NULL DEFAULT true,
  is_verified     BOOLEAN NOT NULL DEFAULT false,
  last_active_at  TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_parent     ON profiles(parent_id);
CREATE INDEX idx_profiles_rank       ON profiles(agent_rank);
CREATE INDEX idx_profiles_referral   ON profiles(referral_code);
CREATE INDEX idx_profiles_name_trgm  ON profiles USING gin(full_name gin_trgm_ops);

-- ================================================================
-- TABLE 2: PRODUCTS
-- ================================================================
CREATE TABLE products (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name         TEXT NOT NULL,
  name_lao     TEXT,
  description  TEXT,
  description_lao TEXT,
  category     TEXT,
  brand        TEXT DEFAULT 'OUMI BAND',
  thumbnail    TEXT,
  images       TEXT[],
  tags         TEXT[],
  is_active    BOOLEAN NOT NULL DEFAULT true,
  is_featured  BOOLEAN NOT NULL DEFAULT false,
  sort_order   INT DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ================================================================
-- TABLE 3: SKUs (Product Variants)
-- ================================================================
CREATE TABLE skus (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id    UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_name  TEXT NOT NULL,
  sku_code      TEXT UNIQUE NOT NULL,
  barcode       TEXT,
  retail_price  NUMERIC(12,2) NOT NULL,
  cost_price    NUMERIC(12,2) NOT NULL,
  weight_g      INT,
  image_url     TEXT,
  attributes    JSONB DEFAULT '{}',
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_skus_product ON skus(product_id);

-- ================================================================
-- TABLE 4: INVENTORY (Real-time, row-level locking)
-- ================================================================
CREATE TABLE inventory (
  sku_id         UUID PRIMARY KEY REFERENCES skus(id) ON DELETE CASCADE,
  qty_total      INT NOT NULL DEFAULT 0 CHECK (qty_total >= 0),
  qty_reserved   INT NOT NULL DEFAULT 0 CHECK (qty_reserved >= 0),
  qty_available  INT GENERATED ALWAYS AS (qty_total - qty_reserved) STORED,
  low_stock_alert INT DEFAULT 20,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ================================================================
-- TABLE 5: TIER PRICING
-- ================================================================
CREATE TABLE tier_pricing (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sku_id     UUID NOT NULL REFERENCES skus(id) ON DELETE CASCADE,
  rank       TEXT NOT NULL CHECK (rank IN ('platinum','gold','silver','bronze')),
  price      NUMERIC(12,2) NOT NULL CHECK (price > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (sku_id, rank)
);

-- ================================================================
-- TABLE 6: ORDERS (Stock + Dropship)
-- ================================================================
CREATE TABLE orders (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_no         TEXT UNIQUE NOT NULL
                   DEFAULT 'OUM-' || to_char(now(),'YYMM') || '-' ||
                           lpad(nextval('order_seq')::text, 5, '0'),
  agent_id         UUID NOT NULL REFERENCES profiles(id),
  order_type       TEXT NOT NULL DEFAULT 'stock'
                   CHECK (order_type IN ('stock','dropship')),
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending','confirmed','packing','shipped','delivered','cancelled','refunded')),
  payment_status   TEXT NOT NULL DEFAULT 'unpaid'
                   CHECK (payment_status IN ('unpaid','paid','refunded')),
  payment_method   TEXT CHECK (payment_method IN ('bcel','onepay','promptpay','transfer','cod')),
  payment_slip_url TEXT,
  payment_ref      TEXT,

  -- Dropship: sender = agent brand shown on parcel
  sender_name      TEXT,
  sender_phone     TEXT,

  -- Recipient
  receiver_name    TEXT NOT NULL,
  receiver_phone   TEXT NOT NULL,
  receiver_address TEXT NOT NULL,
  receiver_district TEXT,
  receiver_province TEXT,
  receiver_country TEXT DEFAULT 'LA',

  subtotal         NUMERIC(14,2) NOT NULL DEFAULT 0,
  shipping_fee     NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount         NUMERIC(14,2) NOT NULL DEFAULT 0,
  total            NUMERIC(14,2) NOT NULL DEFAULT 0,
  points_earned    INT DEFAULT 0,
  tracking_no      TEXT,
  carrier          TEXT,
  note             TEXT,
  admin_note       TEXT,
  ref_agent_code   TEXT,
  shipped_at       TIMESTAMPTZ,
  delivered_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_orders_agent    ON orders(agent_id);
CREATE INDEX idx_orders_status   ON orders(status);
CREATE INDEX idx_orders_created  ON orders(created_at DESC);
CREATE INDEX idx_orders_ref_code ON orders(ref_agent_code);

-- ================================================================
-- TABLE 7: ORDER ITEMS
-- ================================================================
CREATE TABLE order_items (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id    UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sku_id      UUID NOT NULL REFERENCES skus(id),
  qty         INT NOT NULL CHECK (qty > 0),
  unit_price  NUMERIC(12,2) NOT NULL,
  cost_price  NUMERIC(12,2),
  subtotal    NUMERIC(12,2) GENERATED ALWAYS AS (qty * unit_price) STORED
);

CREATE INDEX idx_order_items_order ON order_items(order_id);

-- ================================================================
-- TABLE 8: WALLET LEDGER
-- ================================================================
CREATE TABLE wallet_ledger (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id    UUID NOT NULL REFERENCES profiles(id),
  type          TEXT NOT NULL
                CHECK (type IN ('commission','override','bonus','withdrawal','adjustment','topup','refund')),
  amount        NUMERIC(14,2) NOT NULL,
  balance_after NUMERIC(14,2),
  ref_order_id  UUID REFERENCES orders(id),
  description   TEXT,
  status        TEXT DEFAULT 'completed'
                CHECK (status IN ('pending','completed','failed')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_wallet_profile  ON wallet_ledger(profile_id);
CREATE INDEX idx_wallet_created  ON wallet_ledger(created_at DESC);

-- ================================================================
-- TABLE 9: ASSETS (Marketing Kit)
-- ================================================================
CREATE TABLE assets (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title          TEXT NOT NULL,
  title_lao      TEXT,
  asset_type     TEXT NOT NULL CHECK (asset_type IN ('image','video','caption','pdf','template')),
  storage_path   TEXT NOT NULL,
  thumbnail_url  TEXT,
  file_size_kb   INT,
  min_rank       TEXT NOT NULL DEFAULT 'bronze'
                 CHECK (min_rank IN ('platinum','gold','silver','bronze','member')),
  download_count INT NOT NULL DEFAULT 0,
  tags           TEXT[],
  is_active      BOOLEAN DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ================================================================
-- TABLE 10: LMS COURSES
-- ================================================================
CREATE TABLE courses (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title        TEXT NOT NULL,
  title_lao    TEXT,
  description  TEXT,
  thumbnail    TEXT,
  min_rank     TEXT NOT NULL DEFAULT 'bronze'
               CHECK (min_rank IN ('platinum','gold','silver','bronze','member')),
  sort_order   INT DEFAULT 0,
  is_published BOOLEAN DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE course_lessons (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id   UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  video_url   TEXT,
  duration_s  INT,
  sort_order  INT DEFAULT 0,
  is_free     BOOLEAN DEFAULT false
);

CREATE TABLE course_progress (
  profile_id  UUID REFERENCES profiles(id) ON DELETE CASCADE,
  lesson_id   UUID REFERENCES course_lessons(id) ON DELETE CASCADE,
  completed   BOOLEAN DEFAULT false,
  progress_pct INT DEFAULT 0,
  watched_at  TIMESTAMPTZ,
  PRIMARY KEY (profile_id, lesson_id)
);

-- ================================================================
-- TABLE 11: REWARDS & REDEMPTIONS
-- ================================================================
CREATE TABLE rewards (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name         TEXT NOT NULL,
  description  TEXT,
  points_cost  INT NOT NULL CHECK (points_cost > 0),
  stock        INT NOT NULL DEFAULT 0,
  image_url    TEXT,
  min_rank     TEXT DEFAULT 'member',
  is_active    BOOLEAN DEFAULT true,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE reward_redemptions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id  UUID NOT NULL REFERENCES profiles(id),
  reward_id   UUID NOT NULL REFERENCES rewards(id),
  points_used INT NOT NULL,
  status      TEXT DEFAULT 'pending'
              CHECK (status IN ('pending','fulfilled','cancelled')),
  address     TEXT,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  fulfilled_at TIMESTAMPTZ
);

-- ================================================================
-- TABLE 12: NOTIFICATIONS
-- ================================================================
CREATE TABLE notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id  UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT,
  data        JSONB DEFAULT '{}',
  is_read     BOOLEAN DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notif_profile ON notifications(profile_id, is_read);

-- ================================================================
-- TABLE 13: COMMISSION RULES
-- ================================================================
CREATE TABLE commission_rules (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rank             TEXT UNIQUE NOT NULL,
  self_pct         NUMERIC(5,3) NOT NULL DEFAULT 0,
  override_pct     NUMERIC(5,3) NOT NULL DEFAULT 0,
  override_depth   INT NOT NULL DEFAULT 1,
  points_per_sale  INT NOT NULL DEFAULT 0,
  min_monthly_kip  NUMERIC(14,2) DEFAULT 0,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed default commission rules
INSERT INTO commission_rules(rank, self_pct, override_pct, override_depth, points_per_sale, min_monthly_kip) VALUES
  ('platinum', 0.07, 0.04, 3, 15, 5000000),
  ('gold',     0.05, 0.03, 2, 10, 2000000),
  ('silver',   0.03, 0.01, 1, 5,  800000),
  ('bronze',   0.01, 0.00, 0, 2,  200000);

-- ================================================================
-- UPDATED_AT TRIGGER FUNCTION
-- ================================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated   BEFORE UPDATE ON profiles        FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_products_updated   BEFORE UPDATE ON products        FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_orders_updated     BEFORE UPDATE ON orders          FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_pricing_updated    BEFORE UPDATE ON tier_pricing     FOR EACH ROW EXECUTE FUNCTION update_updated_at();
