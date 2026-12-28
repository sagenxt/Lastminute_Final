-- Migration 009: Pre-Order Commercial (Quotes, Payments, Refunds)
-- Phase 1 • Pre-Order Module v1.1
-- Created: 24 Dec 2026

-- ============================================================================
-- DB-03: Commercial (Quotes, Payments, Refunds)
-- ============================================================================

-- Versioned quotations
CREATE TABLE IF NOT EXISTS public.preorder_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  
  version INT NOT NULL, -- 1, 2, 3... for revisions
  
  -- Quote economics (all in paise)
  subtotal_paise INT NOT NULL,
  discount_paise INT DEFAULT 0,
  tax_paise INT DEFAULT 0,
  total_paise INT NOT NULL,
  
  -- Validity
  issued_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  
  -- Approval
  status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'superseded'
  approval_by_customer_at TIMESTAMP WITH TIME ZONE,
  rejection_reason TEXT,
  
  -- Advance requirement
  advance_required_paise INT,
  advance_deadline TIMESTAMP WITH TIME ZONE,
  
  created_by_user_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_quotes_preorder ON preorder_quotes(preorder_id);
CREATE INDEX idx_quotes_status ON preorder_quotes(status);
CREATE INDEX idx_quotes_expires ON preorder_quotes(expires_at);

-- Payment records (append-only ledger)
CREATE TABLE IF NOT EXISTS public.preorder_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  
  -- Idempotency & tracking
  operation_key VARCHAR(100) UNIQUE NOT NULL, -- Prevents duplicate charges
  reference_id VARCHAR(100), -- External payment ref (bank slip, Razorpay, UPI)
  
  payment_type VARCHAR(20) NOT NULL, -- 'advance', 'balance', 'full'
  method VARCHAR(20) NOT NULL, -- 'cash', 'upi', 'card', 'bank_transfer'
  
  -- Amount details (all in paise)
  amount_paise INT NOT NULL,
  received_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  -- Verification (manager approval required)
  verified BOOLEAN DEFAULT FALSE,
  verified_by_user_id UUID REFERENCES auth.users(id),
  verified_at TIMESTAMP WITH TIME ZONE,
  
  created_by_user_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  CONSTRAINT valid_amount CHECK (amount_paise > 0)
);

CREATE INDEX idx_payments_preorder ON preorder_payments(preorder_id);
CREATE INDEX idx_payments_method ON preorder_payments(method);
CREATE INDEX idx_payments_verified ON preorder_payments(verified);
CREATE INDEX idx_payments_created_at ON preorder_payments(created_at);

-- Refund records (append-only ledger)
CREATE TABLE IF NOT EXISTS public.preorder_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  
  operation_key VARCHAR(100) UNIQUE NOT NULL,
  
  reason VARCHAR(100) NOT NULL, -- 'cancellation', 'overpayment_correction', 'discount_adjustment'
  amount_paise INT NOT NULL,
  
  -- Approval chain
  requested_by_user_id UUID REFERENCES auth.users(id),
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  approved_by_user_id UUID REFERENCES auth.users(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  approval_reason TEXT,
  
  -- Processing
  method VARCHAR(20), -- 'cash', 'upi', 'bank_transfer', 'razorpay'
  reference_id VARCHAR(100),
  processed_at TIMESTAMP WITH TIME ZONE,
  processed_by_user_id UUID REFERENCES auth.users(id),
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  CONSTRAINT valid_amount CHECK (amount_paise > 0)
);

CREATE INDEX idx_refunds_preorder ON preorder_refunds(preorder_id);
CREATE INDEX idx_refunds_approved ON preorder_refunds(approved_by_user_id);
CREATE INDEX idx_refunds_created_at ON preorder_refunds(created_at);

-- ============================================================================
-- Enable RLS (Row Level Security)
-- ============================================================================

ALTER TABLE public.preorder_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preorder_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preorder_refunds ENABLE ROW LEVEL SECURITY;

-- Customers see quotes for their own bookings
CREATE POLICY view_quotes_as_customer ON preorder_quotes
  FOR SELECT USING (
    preorder_id IN (
      SELECT id FROM preorders WHERE customer_id = auth.uid()
    )
  );

-- Staff see quotes for their branch bookings
CREATE POLICY view_quotes_as_staff ON preorder_quotes
  FOR SELECT USING (
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
    )
  );

-- Payment visibility follows preorder RLS
CREATE POLICY view_payments_via_preorder ON preorder_payments
  FOR SELECT USING (
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        customer_id = auth.uid() OR
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid()) OR
        business_id IN (SELECT business_id FROM owner_businesses WHERE user_id = auth.uid())
    )
  );

-- Refund visibility follows preorder RLS
CREATE POLICY view_refunds_via_preorder ON preorder_refunds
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

COMMENT ON TABLE preorder_quotes IS 'Versioned quotations (supports revision workflow)';
COMMENT ON TABLE preorder_payments IS 'Append-only payment ledger (advance + balance)';
COMMENT ON TABLE preorder_refunds IS 'Append-only refund ledger (cancellation, corrections)';
COMMENT ON COLUMN preorder_payments.operation_key IS 'Idempotency key - prevents duplicate charges';
COMMENT ON COLUMN preorder_payments.verified IS 'Manager must verify receipt before confirming payment';
COMMENT ON COLUMN preorder_refunds.operation_key IS 'Idempotency key - prevents duplicate refunds';
