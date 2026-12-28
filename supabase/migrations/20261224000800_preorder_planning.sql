-- Migration 008: Pre-Order Planning (Capacity & Availability)
-- Phase 1 • Pre-Order Module v1.1
-- Created: 24 Dec 2026

-- ============================================================================
-- DB-02: Planning (Capacity & Availability)
-- ============================================================================

-- Branch configuration for pre-orders
CREATE TABLE IF NOT EXISTS public.branch_capacity_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id),
  branch_id UUID NOT NULL REFERENCES branches(id) UNIQUE,
  
  -- Booking rules
  lead_time_minutes INT, -- Minimum minutes before booking allowed
  booking_horizon_days INT, -- How far in future to allow
  cutoff_time_of_day TIME, -- e.g., 15:00 (3 PM for next-day orders)
  
  -- Advance payment rules
  advance_rule VARCHAR(50), -- 'NONE', 'FULL', 'PERCENTAGE_30', or '50000' (paise)
  advance_deadline_minutes INT, -- Hours to pay after quote
  
  -- Quota & limits
  max_pending_requests INT, -- Max unresponded quotes per day
  request_response_sla_minutes INT, -- BR-33: escalate timer
  
  -- Holiday blocks
  holiday_dates JSONB, -- Array of ISO dates
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_by_user_id UUID REFERENCES auth.users(id)
);

CREATE INDEX idx_capacity_rules_branch ON branch_capacity_rules(branch_id);

-- Production capacity by item and date
CREATE TABLE IF NOT EXISTS public.production_capacity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id),
  branch_id UUID NOT NULL REFERENCES branches(id),
  variant_id UUID NOT NULL REFERENCES variants(id),
  
  capacity_date DATE NOT NULL,
  quantity_limit INT NOT NULL, -- Total kitchen capacity for this item
  reserved_quantity INT DEFAULT 0, -- Already booked
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  CONSTRAINT valid_capacity CHECK (quantity_limit >= 0 AND reserved_quantity >= 0)
);

CREATE UNIQUE INDEX idx_capacity_date_variant ON production_capacity(branch_id, variant_id, capacity_date);
CREATE INDEX idx_capacity_branch_date ON production_capacity(branch_id, capacity_date);

-- Temporary capacity hold (expires if not confirmed)
CREATE TABLE IF NOT EXISTS public.slot_holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID REFERENCES preorders(id) ON DELETE SET NULL,
  
  branch_id UUID NOT NULL REFERENCES branches(id),
  pickup_slot_id UUID REFERENCES pickup_slots(id),
  
  hold_key VARCHAR(100) UNIQUE NOT NULL, -- Idempotency
  status VARCHAR(20) DEFAULT 'active', -- 'active', 'confirmed', 'released', 'expired'
  
  -- Hold details (stored as JSON array)
  reserved_items JSONB, -- [{variant_id, quantity}, ...]
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL -- Auto-cleanup after expiry
);

CREATE INDEX idx_holds_preorder ON slot_holds(preorder_id);
CREATE INDEX idx_holds_branch ON slot_holds(branch_id);
CREATE INDEX idx_holds_expires ON slot_holds(expires_at);
CREATE INDEX idx_holds_status ON slot_holds(status);

-- ============================================================================
-- Enable RLS (Row Level Security)
-- ============================================================================

ALTER TABLE public.branch_capacity_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_capacity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slot_holds ENABLE ROW LEVEL SECURITY;

-- Owners can view/update their branch rules
CREATE POLICY view_branch_rules ON branch_capacity_rules
  FOR SELECT USING (
    business_id IN (
      SELECT business_id FROM owner_businesses WHERE user_id = auth.uid()
    )
  );

CREATE POLICY update_branch_rules ON branch_capacity_rules
  FOR UPDATE USING (
    business_id IN (
      SELECT business_id FROM owner_businesses WHERE user_id = auth.uid()
    )
  );

-- ============================================================================
-- Comments for documentation
-- ============================================================================

COMMENT ON TABLE branch_capacity_rules IS 'Branch-level configuration for pre-orders (lead time, cutoff, advance rules)';
COMMENT ON TABLE production_capacity IS 'Available production capacity by item and date (kitchen capacity)';
COMMENT ON TABLE slot_holds IS 'Temporary reservations that expire if not confirmed';
COMMENT ON COLUMN slot_holds.hold_key IS 'Idempotency key to prevent duplicate holds';
COMMENT ON COLUMN slot_holds.reserved_items IS 'JSON array: [{variant_id: uuid, quantity: int}, ...]';
