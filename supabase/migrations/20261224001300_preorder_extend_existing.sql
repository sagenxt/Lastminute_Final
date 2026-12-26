-- Migration 013: Pre-Order Extensions to Existing Tables
-- Phase 1 • Pre-Order Module v1.1
-- Created: 24 Dec 2026

-- ============================================================================
-- Extend variant details for pre-orders
-- ============================================================================

ALTER TABLE IF EXISTS public.variants ADD COLUMN IF NOT EXISTS
  min_lead_time_days INT COMMENT 'Minimum days before this variant can be ordered (Phase 1)';

ALTER TABLE IF EXISTS public.variants ADD COLUMN IF NOT EXISTS
  max_advance_days INT COMMENT 'Maximum days in advance this variant can be pre-ordered';

ALTER TABLE IF EXISTS public.variants ADD COLUMN IF NOT EXISTS
  is_preorder_enabled BOOLEAN DEFAULT FALSE COMMENT 'Can this variant be pre-ordered?';

-- ============================================================================
-- Extend order_status for pre-order tracking
-- ============================================================================

-- Add pre-order specific status values (enum extension via raw SQL)
-- Pre-order statuses: requested → quoted → advance_due → confirmed → preparing → ready → collected
-- These are tracked in preorders.status, but order_status may reference them

ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS
  related_preorder_id UUID COMMENT 'Link to pre-order if this order was generated from one';

ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS
  preorder_slot_id UUID COMMENT 'Reference to preorder_slots for delivery slot tracking';

-- ============================================================================
-- Extend pickup_slots for pre-order integration
-- ============================================================================

ALTER TABLE IF EXISTS public.pickup_slots ADD COLUMN IF NOT EXISTS
  preorder_capacity_available INT COMMENT 'Available slots reserved for pre-orders this day';

ALTER TABLE IF EXISTS public.pickup_slots ADD COLUMN IF NOT EXISTS
  preorder_capacity_booked INT DEFAULT 0 COMMENT 'Currently booked pre-order slots';

-- ============================================================================
-- Create indices for extended columns
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_variants_preorder_enabled
  ON variants(is_preorder_enabled) WHERE is_preorder_enabled = TRUE;

CREATE INDEX IF NOT EXISTS idx_variants_lead_time
  ON variants(min_lead_time_days);

CREATE INDEX IF NOT EXISTS idx_orders_related_preorder
  ON orders(related_preorder_id);

CREATE INDEX IF NOT EXISTS idx_orders_preorder_slot
  ON orders(preorder_slot_id);

-- ============================================================================
-- Comments for documentation
-- ============================================================================

COMMENT ON COLUMN variants.min_lead_time_days IS 'E.g., 7 days for custom cakes, 1 day for ready-made';
COMMENT ON COLUMN variants.max_advance_days IS 'E.g., 90 days max advance for custom cakes';
COMMENT ON COLUMN variants.is_preorder_enabled IS 'Admin controls which variants allow pre-orders';
COMMENT ON COLUMN orders.related_preorder_id IS 'Linking pre-order to final order (Phase 1B)';
COMMENT ON COLUMN pickup_slots.preorder_capacity_available IS 'Slots reserved for pre-orders; excludes walk-in capacity';
COMMENT ON COLUMN pickup_slots.preorder_capacity_booked IS 'Count of confirmed pre-orders using this slot';
