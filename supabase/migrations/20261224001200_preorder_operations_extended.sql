-- Migration 012: Pre-Order Operations Extended (Pauses, Closures, Notifications)
-- Phase 1 • Pre-Order Module v1.1
-- Created: 24 Dec 2026

-- ============================================================================
-- DB-06: Operations Extended (Pauses, Closures, Escalation)
-- ============================================================================

-- Branch pause (temp stop accepting orders)
CREATE TABLE IF NOT EXISTS public.branch_pauses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  
  pause_reason VARCHAR(100) NOT NULL, -- 'staff_shortage', 'supply_issue', 'maintenance', 'custom'
  pause_description TEXT,
  
  pause_from TIMESTAMP WITH TIME ZONE NOT NULL,
  pause_until TIMESTAMP WITH TIME ZONE NOT NULL,
  
  created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  resumed_at TIMESTAMP WITH TIME ZONE,
  
  status VARCHAR(20) DEFAULT 'active' -- 'active', 'resumed', 'cancelled'
);

CREATE INDEX idx_pauses_branch ON branch_pauses(branch_id);
CREATE INDEX idx_pauses_status ON branch_pauses(status);
CREATE INDEX idx_pauses_period ON branch_pauses(pause_from, pause_until);

-- Emergency closure (holiday, closure date)
CREATE TABLE IF NOT EXISTS public.emergency_closures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  
  closure_type VARCHAR(50), -- 'holiday', 'emergency', 'inventory_stocktake'
  closure_date DATE NOT NULL,
  
  closure_reason TEXT,
  affects_all_branches BOOLEAN DEFAULT TRUE,
  affected_branch_ids UUID[] DEFAULT ARRAY[]::UUID[], -- NULL if all
  
  created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  CONSTRAINT closure_period_check CHECK (closure_date >= CURRENT_DATE)
);

CREATE INDEX idx_closures_business ON emergency_closures(business_id);
CREATE INDEX idx_closures_date ON emergency_closures(closure_date);
CREATE INDEX idx_closures_all_branches ON emergency_closures(affects_all_branches);

-- Follow-up tasks (escalation, reminders)
CREATE TABLE IF NOT EXISTS public.follow_up_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID NOT NULL REFERENCES preorders(id) ON DELETE CASCADE,
  
  task_title VARCHAR(255) NOT NULL,
  description TEXT,
  
  task_category VARCHAR(50), -- 'payment_pending', 'design_feedback', 'delivery_pending', 'quality_issue'
  
  assigned_to_user_id UUID REFERENCES auth.users(id),
  created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
  
  priority VARCHAR(20) DEFAULT 'medium', -- 'low', 'medium', 'high', 'urgent'
  due_at TIMESTAMP WITH TIME ZONE,
  
  status VARCHAR(30) DEFAULT 'open', -- 'open', 'in_progress', 'resolved', 'escalated'
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  resolved_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_followup_preorder ON follow_up_tasks(preorder_id);
CREATE INDEX idx_followup_assigned ON follow_up_tasks(assigned_to_user_id);
CREATE INDEX idx_followup_due ON follow_up_tasks(due_at);
CREATE INDEX idx_followup_status ON follow_up_tasks(status);

-- Daily branch reconciliation
CREATE TABLE IF NOT EXISTS public.branch_closing_summary (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  
  closing_date DATE NOT NULL,
  closing_time TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  -- Cash summary
  total_preorders_count INT DEFAULT 0,
  total_booking_value_paise INT DEFAULT 0,
  total_advance_collected_paise INT DEFAULT 0,
  total_pending_paise INT DEFAULT 0,
  
  -- Status breakdown
  pending_quotes_count INT DEFAULT 0,
  pending_payment_count INT DEFAULT 0,
  confirmed_count INT DEFAULT 0,
  ready_for_pickup_count INT DEFAULT 0,
  
  -- Issues
  issues_noted TEXT,
  staff_remarks TEXT,
  
  closed_by_user_id UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  CONSTRAINT unique_closing UNIQUE (branch_id, closing_date)
);

CREATE INDEX idx_closing_branch ON branch_closing_summary(branch_id);
CREATE INDEX idx_closing_date ON branch_closing_summary(closing_date);

-- In-app notifications queue
CREATE TABLE IF NOT EXISTS public.in_app_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  recipient_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  notification_type VARCHAR(50) NOT NULL, -- 'quote_ready', 'payment_reminder', 'ready_for_pickup', 'delivery_scheduled'
  
  related_preorder_id UUID REFERENCES preorders(id) ON DELETE CASCADE,
  
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  
  action_url VARCHAR(500), -- Link to relevant page
  
  read_at TIMESTAMP WITH TIME ZONE,
  dismissed_at TIMESTAMP WITH TIME ZONE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_notifications_user ON in_app_notifications(recipient_user_id);
CREATE INDEX idx_notifications_type ON in_app_notifications(notification_type);
CREATE INDEX idx_notifications_unread ON in_app_notifications(recipient_user_id, read_at);
CREATE INDEX idx_notifications_created ON in_app_notifications(created_at DESC);

-- ============================================================================
-- Enable RLS (Row Level Security)
-- ============================================================================

ALTER TABLE public.branch_pauses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_closures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_up_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_closing_summary ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.in_app_notifications ENABLE ROW LEVEL SECURITY;

-- Staff see pauses for their branch
CREATE POLICY view_pauses_as_staff ON branch_pauses
  FOR SELECT USING (
    branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
  );

-- Manager creates pauses
CREATE POLICY create_pauses_as_manager ON branch_pauses
  FOR INSERT WITH CHECK (
    branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
  );

-- Owner sees closures for business
CREATE POLICY view_closures_as_owner ON emergency_closures
  FOR SELECT USING (
    business_id IN (
      SELECT business_id FROM owner_businesses WHERE user_id = auth.uid()
    )
  );

-- Follow-up tasks visible to assigned staff and owner
CREATE POLICY view_followup_as_staff ON follow_up_tasks
  FOR SELECT USING (
    assigned_to_user_id = auth.uid() OR
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
    )
  );

-- Branch closing visible to branch staff
CREATE POLICY view_closing_as_staff ON branch_closing_summary
  FOR SELECT USING (
    branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
  );

-- Notifications visible only to recipient
CREATE POLICY view_notifications_own ON in_app_notifications
  FOR SELECT USING (recipient_user_id = auth.uid());

-- ============================================================================
-- Comments for documentation
-- ============================================================================

COMMENT ON TABLE branch_pauses IS 'Temporary pauses (e.g., staff shortage) - accepts new orders but notifies wait time';
COMMENT ON TABLE emergency_closures IS 'Full closure dates (holidays) - stops all new pre-orders for affected branches';
COMMENT ON TABLE follow_up_tasks IS 'Escalation queue for payment reminders, design feedback, delivery issues';
COMMENT ON TABLE branch_closing_summary IS 'Daily cash/order reconciliation per branch';
COMMENT ON TABLE in_app_notifications IS 'Real-time notifications in mobile/web app (quote ready, payment due, pickup ready)';
COMMENT ON COLUMN emergency_closures.affects_all_branches IS 'TRUE = business-wide closure; FALSE = only affected_branch_ids';
