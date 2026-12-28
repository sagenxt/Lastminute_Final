-- Migration 011: Pre-Order Operations (Assignments, Handovers, Feedback)
-- Phase 1 • Pre-Order Module v1.1
-- Created: 24 Dec 2026

-- ============================================================================
-- DB-05: Operations (Staff Assignments & Handovers)
-- ============================================================================

-- Staff task assignments
CREATE TABLE IF NOT EXISTS public.staff_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  
  assigned_to_user_id UUID NOT NULL REFERENCES auth.users(id),
  assigned_by_user_id UUID REFERENCES auth.users(id),
  
  task_type VARCHAR(50) NOT NULL, -- 'prepare', 'verify_pickup', 'deliver'
  
  status VARCHAR(30) DEFAULT 'assigned', -- 'assigned', 'in_progress', 'completed', 'blocked'
  
  -- Timing
  start_time TIMESTAMP WITH TIME ZONE,
  promised_by TIMESTAMP WITH TIME ZONE, -- Deadline
  completed_at TIMESTAMP WITH TIME ZONE,
  
  -- Notes
  internal_notes TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_assignments_preorder ON staff_assignments(preorder_id);
CREATE INDEX idx_assignments_staff ON staff_assignments(assigned_to_user_id);
CREATE INDEX idx_assignments_status ON staff_assignments(status);
CREATE INDEX idx_assignments_promised ON staff_assignments(promised_by);

-- Pickup verification (single-use QR pass)
CREATE TABLE IF NOT EXISTS public.pickup_verification (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  
  -- Pass details
  pass_code VARCHAR(50) UNIQUE NOT NULL, -- QR or manual code
  is_single_use BOOLEAN DEFAULT TRUE,
  generated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  -- Verification
  verified_at TIMESTAMP WITH TIME ZONE,
  verified_by_user_id UUID REFERENCES auth.users(id),
  collector_name VARCHAR(255), -- Person who picked up
  
  -- Fulfillment completion
  final_balance_due_paise INT,
  final_payment_received_paise INT,
  
  status VARCHAR(30) DEFAULT 'valid', -- 'valid', 'used', 'expired'
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_verification_preorder ON pickup_verification(preorder_id);
CREATE INDEX idx_verification_code ON pickup_verification(pass_code);
CREATE INDEX idx_verification_status ON pickup_verification(status);

-- Shift handovers (task tracking across shifts)
CREATE TABLE IF NOT EXISTS public.shift_handovers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES branches(id),
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  
  -- Task details
  task_description TEXT NOT NULL,
  priority VARCHAR(20), -- 'low', 'medium', 'high', 'urgent'
  owner_user_id UUID NOT NULL REFERENCES auth.users(id),
  due_at TIMESTAMP WITH TIME ZONE,
  
  -- Handover
  created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  -- Next shift acknowledgement
  acknowledged_by_user_id UUID REFERENCES auth.users(id),
  acknowledged_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  
  -- Escalation
  escalated_to_manager_at TIMESTAMP WITH TIME ZONE,
  
  status VARCHAR(30) DEFAULT 'pending' -- 'pending', 'acknowledged', 'completed', 'escalated'
);

CREATE INDEX idx_handovers_branch ON shift_handovers(branch_id);
CREATE INDEX idx_handovers_preorder ON shift_handovers(preorder_id);
CREATE INDEX idx_handovers_due ON shift_handovers(due_at);
CREATE INDEX idx_handovers_status ON shift_handovers(status);

-- Customer feedback (ratings & reviews)
CREATE TABLE IF NOT EXISTS public.customer_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES auth.users(id),
  
  rating INT, -- 1-5 stars
  comment TEXT,
  
  -- One response per booking
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  -- Privacy
  visible_to_manager BOOLEAN DEFAULT TRUE,
  visible_to_owner BOOLEAN DEFAULT TRUE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  CONSTRAINT valid_rating CHECK (rating >= 1 AND rating <= 5)
);

CREATE UNIQUE INDEX idx_feedback_one_per_booking ON customer_feedback(preorder_id, customer_id);
CREATE INDEX idx_feedback_rating ON customer_feedback(rating);

-- ============================================================================
-- Enable RLS (Row Level Security)
-- ============================================================================

ALTER TABLE public.staff_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_verification ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_handovers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_feedback ENABLE ROW LEVEL SECURITY;

-- Staff see assignments for their branch
CREATE POLICY view_assignments_as_staff ON staff_assignments
  FOR SELECT USING (
    assigned_to_user_id = auth.uid() OR
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
    )
  );

-- Pickup codes visible to staff and customer
CREATE POLICY view_verification_as_staff ON pickup_verification
  FOR SELECT USING (
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
    )
  );

CREATE POLICY view_verification_as_customer ON pickup_verification
  FOR SELECT USING (
    preorder_id IN (
      SELECT id FROM preorders WHERE customer_id = auth.uid()
    )
  );

-- Only staff of branch can verify pickup
CREATE POLICY verify_as_staff ON pickup_verification
  FOR UPDATE USING (
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
    )
  );

-- Handovers visible to relevant staff
CREATE POLICY view_handovers_as_staff ON shift_handovers
  FOR SELECT USING (
    branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
  );

-- Feedback visible to customer, manager, owner
CREATE POLICY view_feedback_as_customer ON customer_feedback
  FOR SELECT USING (customer_id = auth.uid());

CREATE POLICY view_feedback_as_staff ON customer_feedback
  FOR SELECT USING (
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
    ) AND
    visible_to_manager = true
  );

-- ============================================================================
-- Comments for documentation
-- ============================================================================

COMMENT ON TABLE staff_assignments IS 'Track who is preparing each order and by when';
COMMENT ON TABLE pickup_verification IS 'Single-use QR/code for secure pickup verification';
COMMENT ON TABLE shift_handovers IS 'Hand off incomplete work to next shift with acknowledgement';
COMMENT ON TABLE customer_feedback IS 'Post-collection ratings and reviews (1-5 stars)';
COMMENT ON COLUMN shift_handovers.priority IS 'Used for escalation and ordering tasks';
COMMENT ON COLUMN customer_feedback.visible_to_manager IS 'Privacy control - manager sees if true';
