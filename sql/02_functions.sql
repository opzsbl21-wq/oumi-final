-- ================================================================
-- OUMI BAND — Database Functions & Business Logic
-- File: 02_functions.sql
-- Run AFTER 01_schema.sql
-- ================================================================

-- ----------------------------------------------------------------
-- HELPER: rank numeric level for comparisons
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION rank_level(p_rank TEXT)
RETURNS INT AS $$
  SELECT CASE p_rank
    WHEN 'admin'    THEN 99
    WHEN 'platinum' THEN 4
    WHEN 'gold'     THEN 3
    WHEN 'silver'   THEN 2
    WHEN 'bronze'   THEN 1
    ELSE 0
  END;
$$ LANGUAGE sql IMMUTABLE;

-- ----------------------------------------------------------------
-- FUNCTION 1: CONCURRENT STOCK DEDUCTION
-- Prevents overselling via row-level exclusive lock
-- Usage: SELECT deduct_stock('sku-uuid', 2);
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION deduct_stock(
  p_sku_id UUID,
  p_qty    INT
) RETURNS JSONB AS $$
DECLARE
  v_row       inventory%ROWTYPE;
BEGIN
  IF p_qty <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Quantity must be positive');
  END IF;

  -- Exclusive lock on this SKU row — blocks concurrent transactions
  SELECT * INTO v_row
  FROM inventory
  WHERE sku_id = p_sku_id
  FOR UPDATE NOWAIT;  -- NOWAIT: fail fast instead of waiting

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'SKU not found in inventory');
  END IF;

  IF v_row.qty_available < p_qty THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Insufficient stock',
      'available', v_row.qty_available,
      'requested', p_qty
    );
  END IF;

  UPDATE inventory
  SET qty_reserved = qty_reserved + p_qty,
      updated_at   = now()
  WHERE sku_id = p_sku_id;

  RETURN jsonb_build_object(
    'ok',        true,
    'reserved',  p_qty,
    'remaining', v_row.qty_available - p_qty
  );

EXCEPTION WHEN lock_not_available THEN
  -- Another transaction holds the lock — retry from app layer
  RETURN jsonb_build_object('ok', false, 'error', 'Stock is being updated, please retry');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------
-- FUNCTION 2: RELEASE RESERVED STOCK (on cancel/refund)
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION release_stock(p_sku_id UUID, p_qty INT)
RETURNS VOID AS $$
BEGIN
  UPDATE inventory
  SET qty_reserved = GREATEST(0, qty_reserved - p_qty),
      updated_at   = now()
  WHERE sku_id = p_sku_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------
-- FUNCTION 3: CONFIRM STOCK DEDUCTION (on delivery)
-- Moves reserved → actually deducted from total
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION confirm_stock_deduction(p_sku_id UUID, p_qty INT)
RETURNS VOID AS $$
BEGIN
  UPDATE inventory
  SET qty_total    = qty_total - p_qty,
      qty_reserved = GREATEST(0, qty_reserved - p_qty),
      updated_at   = now()
  WHERE sku_id = p_sku_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------
-- FUNCTION 4: RECURSIVE LINEAGE / DOWNLINE QUERY
-- Returns the full team tree under an agent
-- Usage: SELECT * FROM get_downline('agent-uuid', 5);
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_downline(
  p_profile_id UUID,
  p_max_depth  INT DEFAULT 5
)
RETURNS TABLE(
  id         UUID,
  full_name  TEXT,
  agent_rank TEXT,
  parent_id  UUID,
  depth      INT,
  path_names TEXT,
  team_size  BIGINT,
  sales_total NUMERIC
) AS $$
  WITH RECURSIVE lineage AS (
    -- Anchor member
    SELECT
      p.id, p.full_name, p.agent_rank, p.parent_id,
      0 AS depth,
      p.full_name AS path_names
    FROM profiles p
    WHERE p.id = p_profile_id

    UNION ALL

    -- Recursive: children
    SELECT
      child.id, child.full_name, child.agent_rank, child.parent_id,
      lineage.depth + 1,
      lineage.path_names || ' › ' || child.full_name
    FROM profiles child
    INNER JOIN lineage ON child.parent_id = lineage.id
    WHERE lineage.depth < p_max_depth
      AND child.is_active = true
  )
  SELECT
    l.id, l.full_name, l.agent_rank, l.parent_id, l.depth, l.path_names,
    (SELECT count(*) FROM profiles WHERE parent_id = l.id) AS team_size,
    COALESCE(p.total_sales, 0) AS sales_total
  FROM lineage l
  LEFT JOIN profiles p ON p.id = l.id
  WHERE l.id != p_profile_id
  ORDER BY l.depth, l.full_name;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ----------------------------------------------------------------
-- FUNCTION 5: GET TIER PRICE FOR AGENT
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_price_for_agent(
  p_sku_id     UUID,
  p_profile_id UUID
)
RETURNS NUMERIC AS $$
DECLARE
  v_rank    TEXT;
  v_price   NUMERIC;
  v_retail  NUMERIC;
BEGIN
  SELECT agent_rank INTO v_rank FROM profiles WHERE id = p_profile_id;

  -- Check custom tier pricing first
  SELECT price INTO v_price FROM tier_pricing
  WHERE sku_id = p_sku_id AND rank = v_rank;

  -- Fallback to retail
  IF v_price IS NULL THEN
    SELECT retail_price INTO v_retail FROM skus WHERE id = p_sku_id;
    RETURN v_retail;
  END IF;

  RETURN v_price;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ----------------------------------------------------------------
-- FUNCTION 6: COMPLETE ORDER TRANSACTION
-- Atomically: deduct stock, create order, calculate commission
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION place_order(
  p_agent_id       UUID,
  p_order_type     TEXT,
  p_items          JSONB,   -- [{sku_id, qty}]
  p_receiver_name  TEXT,
  p_receiver_phone TEXT,
  p_receiver_addr  TEXT,
  p_sender_name    TEXT DEFAULT NULL,
  p_sender_phone   TEXT DEFAULT NULL,
  p_ref_code       TEXT DEFAULT NULL,
  p_note           TEXT DEFAULT NULL
) RETURNS JSONB AS $$
DECLARE
  v_order_id    UUID := uuid_generate_v4();
  v_order_no    TEXT;
  v_item        JSONB;
  v_sku_id      UUID;
  v_qty         INT;
  v_price       NUMERIC;
  v_subtotal    NUMERIC := 0;
  v_stock_res   JSONB;
  v_points      INT := 0;
  v_rank        TEXT;
BEGIN
  -- Get agent rank
  SELECT agent_rank INTO v_rank FROM profiles WHERE id = p_agent_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Agent not found');
  END IF;

  -- Generate order number
  v_order_no := 'OUM-' || to_char(now(),'YYMM') || '-' || lpad(nextval('order_seq')::text, 5, '0');

  -- Process each item
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_sku_id := (v_item->>'sku_id')::UUID;
    v_qty    := (v_item->>'qty')::INT;

    -- Get tier price
    v_price := get_price_for_agent(v_sku_id, p_agent_id);

    -- Deduct stock (with lock)
    v_stock_res := deduct_stock(v_sku_id, v_qty);
    IF NOT (v_stock_res->>'ok')::BOOLEAN THEN
      RETURN jsonb_build_object('ok', false, 'error', v_stock_res->>'error',
                                'sku_id', v_sku_id);
    END IF;

    -- Insert order item
    INSERT INTO order_items(order_id, sku_id, qty, unit_price,
                            cost_price)
    SELECT v_order_id, v_sku_id, v_qty, v_price, cost_price
    FROM skus WHERE id = v_sku_id;

    v_subtotal := v_subtotal + (v_price * v_qty);
  END LOOP;

  -- Points calculation (10 pts per 100,000 kip)
  v_points := floor(v_subtotal / 100000) * 10;

  -- Create order
  INSERT INTO orders(id, order_no, agent_id, order_type,
    receiver_name, receiver_phone, receiver_address,
    sender_name, sender_phone, ref_agent_code, note,
    subtotal, total, points_earned)
  VALUES (v_order_id, v_order_no, p_agent_id, p_order_type,
    p_receiver_name, p_receiver_phone, p_receiver_addr,
    p_sender_name, p_sender_phone, p_ref_code, p_note,
    v_subtotal, v_subtotal, v_points);

  -- Credit points to agent
  UPDATE profiles
  SET points      = points + v_points,
      total_sales = total_sales + v_subtotal
  WHERE id = p_agent_id;

  -- Trigger commission attribution
  PERFORM calculate_commission(v_order_id, p_agent_id, v_subtotal);

  -- Referral attribution (if came via referral link)
  IF p_ref_code IS NOT NULL THEN
    PERFORM attribute_referral(v_order_id, p_ref_code, v_subtotal);
  END IF;

  RETURN jsonb_build_object(
    'ok',       true,
    'order_id', v_order_id,
    'order_no', v_order_no,
    'total',    v_subtotal,
    'points',   v_points
  );

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------
-- FUNCTION 7: COMMISSION CALCULATION (self + override chain)
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION calculate_commission(
  p_order_id   UUID,
  p_agent_id   UUID,
  p_order_total NUMERIC
) RETURNS VOID AS $$
DECLARE
  v_current_id  UUID := p_agent_id;
  v_parent_id   UUID;
  v_rank        TEXT;
  v_pct         NUMERIC;
  v_commission  NUMERIC;
  v_depth       INT := 0;
  v_rules       commission_rules%ROWTYPE;
BEGIN
  -- Self commission
  SELECT agent_rank INTO v_rank FROM profiles WHERE id = p_agent_id;
  SELECT * INTO v_rules FROM commission_rules WHERE rank = v_rank;
  IF FOUND AND v_rules.self_pct > 0 THEN
    v_commission := round(p_order_total * v_rules.self_pct, 2);
    UPDATE profiles SET wallet_balance = wallet_balance + v_commission WHERE id = p_agent_id;
    INSERT INTO wallet_ledger(profile_id, type, amount, ref_order_id, description)
    VALUES (p_agent_id, 'commission', v_commission, p_order_id,
            'Self commission ' || (v_rules.self_pct*100)::TEXT || '% from ' || p_order_total::TEXT);
  END IF;

  -- Override chain (walk up the tree)
  v_current_id := p_agent_id;
  FOR v_depth IN 1..3 LOOP
    SELECT parent_id INTO v_parent_id FROM profiles WHERE id = v_current_id;
    EXIT WHEN v_parent_id IS NULL;

    SELECT agent_rank INTO v_rank FROM profiles WHERE id = v_parent_id;
    SELECT * INTO v_rules FROM commission_rules WHERE rank = v_rank;

    IF FOUND AND v_rules.override_pct > 0 AND v_depth <= v_rules.override_depth THEN
      v_commission := round(p_order_total * v_rules.override_pct, 2);
      UPDATE profiles SET wallet_balance = wallet_balance + v_commission WHERE id = v_parent_id;
      INSERT INTO wallet_ledger(profile_id, type, amount, ref_order_id, description)
      VALUES (v_parent_id, 'override', v_commission, p_order_id,
              'Override L' || v_depth || ' commission from downline order');
    END IF;

    v_current_id := v_parent_id;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------
-- FUNCTION 8: REFERRAL LINK ATTRIBUTION
-- Called when order has ref_agent_code from personal link
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION attribute_referral(
  p_order_id    UUID,
  p_ref_code    TEXT,
  p_order_total NUMERIC
) RETURNS VOID AS $$
DECLARE
  v_agent_id  UUID;
  v_rank      TEXT;
  v_pct       NUMERIC;
  v_amount    NUMERIC;
BEGIN
  SELECT id, agent_rank INTO v_agent_id, v_rank
  FROM profiles
  WHERE referral_code = upper(p_ref_code) AND is_active = true;

  IF NOT FOUND THEN RETURN; END IF;

  v_pct := CASE v_rank
    WHEN 'platinum' THEN 0.05
    WHEN 'gold'     THEN 0.04
    WHEN 'silver'   THEN 0.03
    WHEN 'bronze'   THEN 0.02
    ELSE 0
  END;

  IF v_pct = 0 THEN RETURN; END IF;

  v_amount := round(p_order_total * v_pct, 2);

  UPDATE profiles
  SET wallet_balance = wallet_balance + v_amount
  WHERE id = v_agent_id;

  INSERT INTO wallet_ledger(profile_id, type, amount, ref_order_id, description)
  VALUES (v_agent_id, 'commission', v_amount, p_order_id,
          'Referral commission ' || (v_pct*100)::TEXT || '% via link');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------
-- FUNCTION 9: WALLET WITHDRAWAL REQUEST
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION request_withdrawal(
  p_profile_id UUID,
  p_amount     NUMERIC
) RETURNS JSONB AS $$
DECLARE
  v_balance NUMERIC;
BEGIN
  SELECT wallet_balance INTO v_balance
  FROM profiles WHERE id = p_profile_id FOR UPDATE;

  IF v_balance < p_amount THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Insufficient balance',
                              'balance', v_balance);
  END IF;

  IF p_amount < 50000 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Minimum withdrawal 50,000 kip');
  END IF;

  UPDATE profiles
  SET wallet_balance = wallet_balance - p_amount
  WHERE id = p_profile_id;

  INSERT INTO wallet_ledger(profile_id, type, amount, balance_after, description, status)
  VALUES (p_profile_id, 'withdrawal', -p_amount, v_balance - p_amount,
          'Withdrawal request', 'pending');

  RETURN jsonb_build_object('ok', true, 'amount', p_amount,
                            'new_balance', v_balance - p_amount);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------
-- FUNCTION 10: AUTO RANK UPGRADE CHECK
-- Run nightly via pg_cron or Supabase Edge Function cron
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION check_rank_upgrades()
RETURNS TABLE(profile_id UUID, old_rank TEXT, new_rank TEXT) AS $$
DECLARE
  v_profile   RECORD;
  v_new_rank  TEXT;
BEGIN
  FOR v_profile IN
    SELECT p.id, p.agent_rank, p.total_sales,
           (SELECT sum(total_sales) FROM profiles WHERE parent_id = p.id) AS team_sales
    FROM profiles p
    WHERE p.agent_rank NOT IN ('admin','platinum') AND p.is_active = true
  LOOP
    v_new_rank := v_profile.agent_rank;

    -- Promotion rules (monthly sales thresholds)
    IF v_profile.total_sales >= 50000000 AND v_profile.agent_rank != 'platinum' THEN
      v_new_rank := 'platinum';
    ELSIF v_profile.total_sales >= 20000000 AND rank_level(v_profile.agent_rank) < 3 THEN
      v_new_rank := 'gold';
    ELSIF v_profile.total_sales >= 8000000 AND rank_level(v_profile.agent_rank) < 2 THEN
      v_new_rank := 'silver';
    ELSIF v_profile.total_sales >= 2000000 AND v_profile.agent_rank = 'member' THEN
      v_new_rank := 'bronze';
    END IF;

    IF v_new_rank != v_profile.agent_rank THEN
      UPDATE profiles SET agent_rank = v_new_rank WHERE id = v_profile.id;
      profile_id := v_profile.id;
      old_rank   := v_profile.agent_rank;
      new_rank   := v_new_rank;

      -- Notify agent
      INSERT INTO notifications(profile_id, type, title, body)
      VALUES (v_profile.id, 'rank_upgrade',
              '🎉 ທ່ານໄດ້ Upgrade ເປັນ ' || upper(v_new_rank) || '!',
              'ຂໍສະແດງຄວາມຍິນດີ! ທ່ານໄດ້ຮັບ rank ໃໝ່ ' || v_new_rank);

      RETURN NEXT;
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
