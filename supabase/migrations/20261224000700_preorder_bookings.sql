-- Migration 007: Pre-Order Core Booking Tables
-- Phase 1 • Pre-Order Module v1.1
-- Created: 24 Dec 2026

-- ============================================================================
-- DB-01: Booking (Core Pre-Order Header)
-- ============================================================================

-- Main pre-order booking record
CREATE TABLE IF NOT EXISTS public.preorders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id),
  brand_id UUID NOT NULL REFERENCES brands(id),
  branch_id UUID NOT NULL REFERENCES branches(id),
  
  -- Customer identity (NULL for walk-ins via staff)
  customer_id UUID REFERENCES auth.users(id),
  
  -- Contact info (for walk-ins or override)
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(255),
  customer_name VARCHAR(255) NOT NULL,
  
  -- Booking details
  source VARCHAR(20) NOT NULL, -- 'online', 'counter', 'phone', 'whatsapp'
  pickup_slot_id UUID REFERENCES pickup_slots(id),
  pickup_date DATE NOT NULL,
  
  -- Status & tracking
  status VARCHAR(30) NOT NULL DEFAULT 'requested', -- 'requested', 'quoted', 'advance_due', 'confirmed', 'preparing', 'ready', 'collected', 'cancelled', 'no_show'
  reference VARCHAR(50) NOT NULL UNIQUE, -- e.g., "PO-20261224-001"
  submission_key VARCHAR(100) UNIQUE NOT NULL, -- Idempotency key
  
  -- Specification (stored snapshot)
  booking_type VARCHAR(30) NOT NULL, -- 'pickup', 'custom_cake', 'bulk_order', 'snack_box'
  specification JSONB, -- Stores cake specs, box templates, bulk items
  
  -- Versioning
  version INT DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by_user_id UUID REFERENCES auth.users(id),
  updated_by_user_id UUID REFERENCES auth.users(id)
);

CREATE INDEX idx_preorders_business_branch ON preorders(business_id, branch_id);
CREATE INDEX idx_preorders_customer ON preorders(customer_id);
CREATE INDEX idx_preorders_reference ON preorders(reference);
CREATE INDEX idx_preorders_status ON preorders(status);
CREATE INDEX idx_preorders_pickup_date ON preorders(pickup_date);
CREATE INDEX idx_preorders_created_at ON preorders(created_at);

-- Line items for pre-order
CREATE TABLE IF NOT EXISTS public.preorder_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  
  -- Product reference (snapshot from catalog)
  variant_id UUID REFERENCES variants(id),
  item_name VARCHAR(255) NOT NULL,
  quantity INT NOT NULL,
  quantity_unit VARCHAR(20), -- 'pcs', 'grams', 'boxes'
  
  -- Price snapshot (at booking time, in paise)
  unit_price_paise INT NOT NULL,
  discount_paise INT DEFAULT 0,
  line_total_paise INT NOT NULL, -- Quantity × unit_price - discount
  
  -- Specifications (for custom items)
  specifications JSONB, -- Flavor, size, weight, etc.
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_preorder_items_preorder ON preorder_items(preorder_id);

-- Audit trail for all pre-order changes
CREATE TABLE IF NOT EXISTS public.preorder_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  
  event_type VARCHAR(50) NOT NULL, -- 'created', 'quoted', 'approved', 'confirmed', 'payment_received', etc.
  status_after VARCHAR(30),
  details JSONB, -- Flexible storage for event-specific data
  
  created_by_user_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_events_preorder ON preorder_events(preorder_id);
CREATE INDEX idx_events_created_at ON preorder_events(created_at);
CREATE INDEX idx_events_type ON preorder_events(event_type);

-- ============================================================================
-- Enable RLS (Row Level Security)
-- ============================================================================

ALTER TABLE public.preorders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preorder_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preorder_events ENABLE ROW LEVEL SECURITY;

-- Customers see only their own bookings
CREATE POLICY customer_view_own_bookings ON preorders
  FOR SELECT USING (customer_id = auth.uid());

-- Staff see only their branch bookings
CREATE POLICY staff_view_branch_bookings ON preorders
  FOR SELECT USING (
    branch_id IN (
      SELECT branch_id FROM staff_branches 
      WHERE user_id = auth.uid()
    )
  );

-- Owners see only their business bookings
CREATE POLICY owner_view_business ON preorders
  FOR SELECT USING (
    business_id IN (
      SELECT business_id FROM owner_businesses 
      WHERE user_id = auth.uid()
    )
  );

-- Items and events inherit booking RLS
CREATE POLICY view_items_via_preorder ON preorder_items
  FOR SELECT USING (
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        customer_id = auth.uid() OR
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid()) OR
        business_id IN (SELECT business_id FROM owner_businesses WHERE user_id = auth.uid())
    )
  );

CREATE POLICY view_events_via_preorder ON preorder_events
  FOR SELECT USING (
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        customer_id = auth.uid() OR
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid()) OR
        business_id IN (SELECT business_id FROM owner_businesses WHERE user_id = auth.uid())
    )
  );

-- ============================================================================
-- Comments for documentation
-- ============================================================================

COMMENT ON TABLE preorders IS 'Main pre-order booking record (Phase 1 Pre-Order Module)';
COMMENT ON TABLE preorder_items IS 'Line items for pre-orders (cakes, boxes, bulk items)';
COMMENT ON TABLE preorder_events IS 'Audit trail for all pre-order changes and transitions';
COMMENT ON COLUMN preorders.reference IS 'Unique booking reference like PO-20261224-001';
COMMENT ON COLUMN preorders.submission_key IS 'Idempotency key to prevent duplicate bookings';
COMMENT ON COLUMN preorders.specification IS 'JSON spec for cake/box/bulk (flavor, weight, inscr., etc.)';
COMMENT ON COLUMN preorder_items.line_total_paise IS 'Amount in paise (100 paise = ₹1)';
