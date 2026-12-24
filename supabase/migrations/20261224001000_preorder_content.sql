-- Migration 010: Pre-Order Content (Designs, Templates, Media)
-- Phase 1 • Pre-Order Module v1.1
-- Created: 24 Dec 2026

-- ============================================================================
-- DB-04: Content (Designs & Templates)
-- ============================================================================

-- Cake design gallery
CREATE TABLE IF NOT EXISTS public.cake_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id),
  
  name VARCHAR(255) NOT NULL,
  description TEXT,
  occasion VARCHAR(50), -- 'birthday', 'wedding', 'anniversary', 'custom'
  
  -- Pricing (in paise)
  base_price_paise INT,
  price_range_min_paise INT,
  price_range_max_paise INT,
  
  -- Availability
  lead_time_days INT, -- Minimum prep time
  is_available BOOLEAN DEFAULT TRUE,
  
  -- Media
  gallery_image_url VARCHAR(500), -- Public design photo
  storage_key VARCHAR(255), -- For Supabase Storage
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by_user_id UUID REFERENCES auth.users(id)
);

CREATE INDEX idx_designs_business ON cake_designs(business_id);
CREATE INDEX idx_designs_occasion ON cake_designs(occasion);
CREATE INDEX idx_designs_available ON cake_designs(is_available);

-- Media attachments (customer photos, finished cakes)
CREATE TABLE IF NOT EXISTS public.media_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preorder_id UUID REFERENCES preorders(id) ON DELETE CASCADE,
  
  attachment_type VARCHAR(30) NOT NULL, -- 'design_reference', 'finished_photo', 'ingredient_image'
  
  file_name VARCHAR(255) NOT NULL,
  storage_key VARCHAR(255) NOT NULL, -- Supabase Storage path
  file_size_bytes INT,
  mime_type VARCHAR(50),
  
  -- Access control
  created_by_user_id UUID REFERENCES auth.users(id),
  viewable_by_customer BOOLEAN DEFAULT FALSE,
  shared_at TIMESTAMP WITH TIME ZONE,
  
  -- Retention (auto-delete after 90 days per business decision)
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE, -- Auto-delete after retention period
  
  CONSTRAINT valid_storage_key CHECK (storage_key ~ '^[a-z0-9/._-]+$')
);

CREATE INDEX idx_attachments_preorder ON media_attachments(preorder_id);
CREATE INDEX idx_attachments_type ON media_attachments(attachment_type);
CREATE INDEX idx_attachments_expires ON media_attachments(expires_at);
CREATE INDEX idx_attachments_shared ON media_attachments(viewable_by_customer, shared_at);

-- ============================================================================
-- Enable RLS (Row Level Security)
-- ============================================================================

ALTER TABLE public.cake_designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_attachments ENABLE ROW LEVEL SECURITY;

-- Public read for designs (anyone can view)
CREATE POLICY view_designs_public ON cake_designs
  FOR SELECT USING (is_available = true);

-- Owner can manage designs
CREATE POLICY manage_designs_as_owner ON cake_designs
  FOR ALL USING (
    business_id IN (
      SELECT business_id FROM owner_businesses WHERE user_id = auth.uid()
    )
  );

-- Customer sees design references they uploaded
CREATE POLICY view_designs_ref_as_customer ON media_attachments
  FOR SELECT USING (
    attachment_type = 'design_reference' AND
    created_by_user_id = auth.uid()
  );

-- Customer sees finished photos shared with them
CREATE POLICY view_finished_photos_as_customer ON media_attachments
  FOR SELECT USING (
    attachment_type = 'finished_photo' AND
    viewable_by_customer = true AND
    preorder_id IN (
      SELECT id FROM preorders WHERE customer_id = auth.uid()
    )
  );

-- Staff see media for their branch bookings
CREATE POLICY view_media_as_staff ON media_attachments
  FOR SELECT USING (
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
    )
  );

-- Staff can upload photos
CREATE POLICY create_media_as_staff ON media_attachments
  FOR INSERT WITH CHECK (
    preorder_id IN (
      SELECT id FROM preorders WHERE 
        branch_id IN (SELECT branch_id FROM staff_branches WHERE user_id = auth.uid())
    ) AND
    attachment_type IN ('finished_photo', 'ingredient_image')
  );

-- ============================================================================
-- Comments for documentation
-- ============================================================================

COMMENT ON TABLE cake_designs IS 'Public cake design gallery (admin-uploaded only per Phase 1)';
COMMENT ON TABLE media_attachments IS 'Customer design references and finished cake photos (90-day retention)';
COMMENT ON COLUMN media_attachments.storage_key IS 'Path in Supabase Storage (e.g., preorders/po-123/photo.jpg)';
COMMENT ON COLUMN media_attachments.expires_at IS 'Auto-delete after 90 days (Phase 1 decision)';
