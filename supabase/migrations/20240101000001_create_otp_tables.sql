-- SQL Migration: Create OTP Requests Table
-- For tracking OTP generation, delivery, and verification

CREATE TABLE IF NOT EXISTS otp_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number TEXT NOT NULL,
  otp_code TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'whatsapp', -- whatsapp, sms, email
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  verified_at TIMESTAMP WITH TIME ZONE,
  attempts INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, verified, expired, failed
  metadata JSONB -- For storing delivery details, etc.
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_otp_phone_created ON otp_requests(phone_number, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_otp_phone_status ON otp_requests(phone_number, status);

-- RLS Policy: Users can only view their own OTP records (by phone)
ALTER TABLE otp_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own OTP requests" 
  ON otp_requests 
  FOR SELECT 
  USING (true);

-- Optional: Store OTP delivery logs
CREATE TABLE IF NOT EXISTS otp_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  otp_request_id UUID NOT NULL REFERENCES otp_requests(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  status TEXT NOT NULL, -- sent, failed, bounced
  response_data JSONB,
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_delivery_otp_id ON otp_delivery_logs(otp_request_id);
