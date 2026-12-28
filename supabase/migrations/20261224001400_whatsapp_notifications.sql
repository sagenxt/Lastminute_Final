-- Migration: WhatsApp Audit Log Table
-- Phase: Pre-Order Module v1.2
-- Created: 24 Dec 2026

-- ============================================================================
-- WhatsApp Audit Log Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  
  phone_number VARCHAR(20) NOT NULL,
  message_id VARCHAR(500), -- Message ID from Twilio or Meta API
  
  status VARCHAR(30) NOT NULL, -- 'sent', 'pending', 'failed', 'delivered'
  
  message_text TEXT,
  error_message TEXT,
  
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  delivered_at TIMESTAMP WITH TIME ZONE,
  
  api_provider VARCHAR(50), -- 'twilio', 'meta', 'test'
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_whatsapp_audit_preorder ON whatsapp_audit_log(preorder_id);
CREATE INDEX idx_whatsapp_audit_phone ON whatsapp_audit_log(phone_number);
CREATE INDEX idx_whatsapp_audit_status ON whatsapp_audit_log(status);
CREATE INDEX idx_whatsapp_audit_sent_at ON whatsapp_audit_log(sent_at DESC);
CREATE INDEX idx_whatsapp_audit_created ON whatsapp_audit_log(created_at DESC);

-- ============================================================================
-- Update In-App Notifications Table
-- ============================================================================

-- Add WhatsApp status tracking column if it doesn't exist
ALTER TABLE public.in_app_notifications
ADD COLUMN IF NOT EXISTS whatsapp_sent_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS whatsapp_message_id VARCHAR(500),
ADD COLUMN IF NOT EXISTS whatsapp_status VARCHAR(30);

CREATE INDEX IF NOT EXISTS idx_notifications_whatsapp_status 
ON in_app_notifications(whatsapp_status)
WHERE whatsapp_status IS NOT NULL;

-- ============================================================================
-- Enable RLS
-- ============================================================================

ALTER TABLE public.whatsapp_audit_log ENABLE ROW LEVEL SECURITY;

-- Only admins and branch staff can view WhatsApp audit logs
CREATE POLICY view_whatsapp_audit_as_staff ON whatsapp_audit_log
  FOR SELECT USING (
    -- Admin can view all
    EXISTS (
      SELECT 1 FROM users u 
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
    OR
    -- Staff can view for their branch
    preorder_id IN (
      SELECT p.id FROM preorders p
      WHERE p.branch_id IN (
        SELECT branch_id FROM staff_branches WHERE user_id = auth.uid()
      )
    )
  );

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON TABLE whatsapp_audit_log IS 'Audit trail of all WhatsApp messages sent for pre-orders; tracks delivery status and errors';
COMMENT ON COLUMN whatsapp_audit_log.status IS 'sent=message accepted by API; pending=processing; failed=immediate error; delivered=confirmation from API';
COMMENT ON COLUMN whatsapp_audit_log.api_provider IS 'Which WhatsApp API was used (Twilio, Meta, or test mode)';
