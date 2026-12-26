-- Migration 015: Branch Capacity Management System
-- Phase 1 • Pre-Order Module v1.2
-- Created: 24 Dec 2026

-- ============================================================================
-- CM-01: Capacity Limits & Daily Tracking
-- ============================================================================

-- Branch capacity limits per order type
CREATE TABLE IF NOT EXISTS public.branch_capacity_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  
  order_type VARCHAR(50) NOT NULL, -- 'scheduled', 'cake', 'bulk', 'box'
  capacity_per_day INTEGER NOT NULL DEFAULT 50,
  
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  
  created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  status VARCHAR(20) DEFAULT 'active', -- 'active', 'suspended', 'archived'
  
  CONSTRAINT capacity_positive CHECK (capacity_per_day > 0),
  CONSTRAINT date_range_valid CHECK (end_date IS NULL OR end_date >= start_date),
  CONSTRAINT order_type_valid CHECK (order_type IN ('scheduled', 'cake', 'bulk', 'box')),
  UNIQUE(branch_id, order_type, start_date) -- One active limit per branch+type+date range
);

CREATE INDEX idx_capacity_branch ON branch_capacity_limits(branch_id);
CREATE INDEX idx_capacity_type ON branch_capacity_limits(order_type);
CREATE INDEX idx_capacity_active ON branch_capacity_limits(status, start_date, end_date);
CREATE INDEX idx_capacity_lookup ON branch_capacity_limits(branch_id, order_type, start_date);

-- Daily preorder count tracking
CREATE TABLE IF NOT EXISTS public.preorder_daily_count (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  
  order_date DATE NOT NULL, -- Date orders are for (pickup date)
  order_type VARCHAR(50) NOT NULL, -- 'scheduled', 'cake', 'bulk', 'box'
  
  orders_placed INTEGER DEFAULT 0,
  
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  CONSTRAINT order_count_non_negative CHECK (orders_placed >= 0),
  UNIQUE(branch_id, order_date, order_type)
);

CREATE INDEX idx_daily_branch_date ON preorder_daily_count(branch_id, order_date);
CREATE INDEX idx_daily_type ON preorder_daily_count(order_type);
CREATE INDEX idx_daily_capacity_check ON preorder_daily_count(branch_id, order_date, order_type);

-- Capacity audit log
CREATE TABLE IF NOT EXISTS public.capacity_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  
  action VARCHAR(50) NOT NULL, -- 'created', 'updated', 'suspended', 'resumed'
  resource_type VARCHAR(50) NOT NULL, -- 'capacity_limit', 'capacity_suspension'
  resource_id UUID,
  
  old_value JSONB,
  new_value JSONB,
  
  user_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  notes TEXT
);

CREATE INDEX idx_audit_branch ON capacity_audit_log(branch_id);
CREATE INDEX idx_audit_action ON capacity_audit_log(action);
CREATE INDEX idx_audit_created ON capacity_audit_log(created_at);

-- View: Current available capacity for today and upcoming days
CREATE OR REPLACE VIEW capacity_availability AS
SELECT 
  bcl.branch_id,
  bcl.order_type,
  CURRENT_DATE AS check_date,
  bcl.capacity_per_day,
  COALESCE(pdc.orders_placed, 0) AS orders_placed,
  (bcl.capacity_per_day - COALESCE(pdc.orders_placed, 0)) AS available_slots,
  CASE 
    WHEN COALESCE(pdc.orders_placed, 0) >= bcl.capacity_per_day THEN 'full'
    WHEN COALESCE(pdc.orders_placed, 0) >= (bcl.capacity_per_day * 0.8) THEN 'high'
    WHEN COALESCE(pdc.orders_placed, 0) >= (bcl.capacity_per_day * 0.5) THEN 'medium'
    ELSE 'low'
  END AS occupancy_level
FROM branch_capacity_limits bcl
LEFT JOIN preorder_daily_count pdc 
  ON bcl.branch_id = pdc.branch_id 
  AND pdc.order_type = bcl.order_type 
  AND pdc.order_date = CURRENT_DATE
WHERE bcl.status = 'active'
  AND bcl.start_date <= CURRENT_DATE
  AND (bcl.end_date IS NULL OR bcl.end_date >= CURRENT_DATE);

-- Function: Increment daily order count
CREATE OR REPLACE FUNCTION increment_daily_order_count(
  p_branch_id UUID,
  p_order_date DATE,
  p_order_type VARCHAR
)
RETURNS BOOLEAN AS $$
BEGIN
  INSERT INTO preorder_daily_count (branch_id, order_date, order_type, orders_placed)
  VALUES (p_branch_id, p_order_date, p_order_type, 1)
  ON CONFLICT (branch_id, order_date, order_type) 
  DO UPDATE SET 
    orders_placed = orders_placed + 1,
    last_updated = now();
  
  RETURN TRUE;
EXCEPTION WHEN OTHERS THEN
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql;

-- Function: Check if capacity exists for a date
CREATE OR REPLACE FUNCTION check_capacity_available(
  p_branch_id UUID,
  p_order_date DATE,
  p_order_type VARCHAR
)
RETURNS TABLE(
  available BOOLEAN,
  capacity_per_day INTEGER,
  orders_placed INTEGER,
  available_slots INTEGER,
  reason TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    CASE 
      WHEN bcl.id IS NULL THEN FALSE
      WHEN COALESCE(pdc.orders_placed, 0) >= bcl.capacity_per_day THEN FALSE
      ELSE TRUE
    END::BOOLEAN AS available,
    COALESCE(bcl.capacity_per_day, 0)::INTEGER AS capacity_per_day,
    COALESCE(pdc.orders_placed, 0)::INTEGER AS orders_placed,
    (COALESCE(bcl.capacity_per_day, 0) - COALESCE(pdc.orders_placed, 0))::INTEGER AS available_slots,
    CASE
      WHEN bcl.id IS NULL THEN 'No capacity limit configured for this date'
      WHEN bcl.start_date > p_order_date THEN 'Capacity limit not yet active'
      WHEN bcl.end_date IS NOT NULL AND bcl.end_date < p_order_date THEN 'Capacity limit expired'
      WHEN COALESCE(pdc.orders_placed, 0) >= bcl.capacity_per_day THEN 'Fully booked'
      ELSE 'Available'
    END AS reason
  FROM branch_capacity_limits bcl
  LEFT JOIN preorder_daily_count pdc 
    ON bcl.branch_id = pdc.branch_id 
    AND pdc.order_type = p_order_type 
    AND pdc.order_date = p_order_date
  WHERE bcl.branch_id = p_branch_id
    AND bcl.order_type = p_order_type
    AND bcl.status = 'active'
    AND bcl.start_date <= p_order_date
    AND (bcl.end_date IS NULL OR bcl.end_date >= p_order_date)
  LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- Trigger: Auto-create capacity tracking on first preorder
CREATE OR REPLACE FUNCTION create_daily_count_trigger()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO preorder_daily_count (branch_id, order_date, order_type, orders_placed)
  VALUES (NEW.branch_id, NEW.pickup_date::DATE, 
    CASE 
      WHEN NEW.booking_type = 'scheduled-order' THEN 'scheduled'
      WHEN NEW.booking_type = 'custom-cake' THEN 'cake'
      WHEN NEW.booking_type = 'bulk-order' THEN 'bulk'
      WHEN NEW.booking_type = 'snack-box' THEN 'box'
      ELSE 'scheduled'
    END, 1)
  ON CONFLICT (branch_id, order_date, order_type) 
  DO UPDATE SET 
    orders_placed = orders_placed + 1,
    last_updated = now();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER preorder_capacity_tracker
AFTER INSERT ON preorders
FOR EACH ROW
EXECUTE FUNCTION create_daily_count_trigger();
