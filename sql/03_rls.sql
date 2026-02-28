-- ================================================================
-- OUMI BAND — Row Level Security (RLS)
-- File: 03_rls.sql
-- Run AFTER 02_functions.sql
-- ================================================================

-- Enable RLS on all sensitive tables
ALTER TABLE profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders              ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items         ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_ledger       ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets              ENABLE ROW LEVEL SECURITY;
ALTER TABLE tier_pricing        ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses             ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_progress     ENABLE ROW LEVEL SECURITY;
ALTER TABLE reward_redemptions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications       ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------
-- HELPER: is current user admin?
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND agent_rank = 'admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ----------------------------------------------------------------
-- PROFILES
-- ----------------------------------------------------------------
-- SELECT: see yourself, your direct downline, full tree (via get_downline)
CREATE POLICY "profiles_select" ON profiles FOR SELECT
  USING (
    id = auth.uid()
    OR is_admin()
    OR id IN (SELECT id FROM get_downline(auth.uid(), 5))
  );

-- INSERT: only new user creating their own profile (via trigger/API)
CREATE POLICY "profiles_insert" ON profiles FOR INSERT
  WITH CHECK (id = auth.uid());

-- UPDATE: own profile only (rank changes by admin via service role)
CREATE POLICY "profiles_update" ON profiles FOR UPDATE
  USING (id = auth.uid() OR is_admin())
  WITH CHECK (
    -- Regular users cannot change their own rank or wallet
    is_admin()
    OR (
      id = auth.uid()
      AND agent_rank = (SELECT agent_rank FROM profiles WHERE id = auth.uid())
      AND wallet_balance = (SELECT wallet_balance FROM profiles WHERE id = auth.uid())
    )
  );

-- ----------------------------------------------------------------
-- ORDERS
-- ----------------------------------------------------------------
CREATE POLICY "orders_select" ON orders FOR SELECT
  USING (
    agent_id = auth.uid()
    OR is_admin()
    OR agent_id IN (SELECT id FROM get_downline(auth.uid(), 5))
  );

CREATE POLICY "orders_insert" ON orders FOR INSERT
  WITH CHECK (agent_id = auth.uid() OR is_admin());

CREATE POLICY "orders_update" ON orders FOR UPDATE
  USING (
    -- Agents can only update their own pending orders
    (agent_id = auth.uid() AND status = 'pending')
    OR is_admin()
  );

-- ----------------------------------------------------------------
-- ORDER ITEMS (read-only for agents)
-- ----------------------------------------------------------------
CREATE POLICY "order_items_select" ON order_items FOR SELECT
  USING (
    order_id IN (SELECT id FROM orders WHERE agent_id = auth.uid())
    OR is_admin()
  );

-- ----------------------------------------------------------------
-- WALLET LEDGER (read-only for agents)
-- ----------------------------------------------------------------
CREATE POLICY "wallet_select" ON wallet_ledger FOR SELECT
  USING (profile_id = auth.uid() OR is_admin());

-- Agents cannot write directly — only via functions
CREATE POLICY "wallet_insert_admin" ON wallet_ledger FOR INSERT
  WITH CHECK (is_admin());

-- ----------------------------------------------------------------
-- TIER PRICING (everyone reads, only admin writes)
-- ----------------------------------------------------------------
CREATE POLICY "tier_pricing_select" ON tier_pricing FOR SELECT
  USING (true);

CREATE POLICY "tier_pricing_write" ON tier_pricing FOR ALL
  USING (is_admin())
  WITH CHECK (is_admin());

-- ----------------------------------------------------------------
-- ASSETS (rank-gated access)
-- ----------------------------------------------------------------
CREATE POLICY "assets_select" ON assets FOR SELECT
  USING (
    is_active = true
    AND (
      is_admin()
      OR rank_level((SELECT agent_rank FROM profiles WHERE id = auth.uid()))
         >= rank_level(min_rank)
    )
  );

CREATE POLICY "assets_write" ON assets FOR ALL
  USING (is_admin()) WITH CHECK (is_admin());

-- ----------------------------------------------------------------
-- COURSES & PROGRESS (rank-gated)
-- ----------------------------------------------------------------
CREATE POLICY "courses_select" ON courses FOR SELECT
  USING (
    is_published = true
    AND (
      is_admin()
      OR rank_level((SELECT agent_rank FROM profiles WHERE id = auth.uid()))
         >= rank_level(min_rank)
    )
  );

CREATE POLICY "course_progress_own" ON course_progress FOR ALL
  USING (profile_id = auth.uid() OR is_admin())
  WITH CHECK (profile_id = auth.uid() OR is_admin());

-- ----------------------------------------------------------------
-- REWARD REDEMPTIONS
-- ----------------------------------------------------------------
CREATE POLICY "redemptions_own" ON reward_redemptions FOR SELECT
  USING (profile_id = auth.uid() OR is_admin());

CREATE POLICY "redemptions_insert" ON reward_redemptions FOR INSERT
  WITH CHECK (profile_id = auth.uid());

-- ----------------------------------------------------------------
-- NOTIFICATIONS (own only)
-- ----------------------------------------------------------------
CREATE POLICY "notif_own" ON notifications FOR ALL
  USING (profile_id = auth.uid() OR is_admin())
  WITH CHECK (profile_id = auth.uid() OR is_admin());
