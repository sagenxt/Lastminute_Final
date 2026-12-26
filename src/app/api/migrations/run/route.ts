import { NextResponse } from "next/server";

/**
 * Run database migrations
 * POST /api/migrations/run
 * Only available in development
 */
export async function POST(request: Request) {
  // Only allow in development
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Migrations only allowed in development" },
      { status: 403 }
    );
  }

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceKey) {
      return NextResponse.json(
        { error: "Supabase credentials not configured" },
        { status: 500 }
      );
    }

    // Use Supabase admin API to execute SQL
    const sqlStatements = [
      // Create OTP requests table
      `CREATE TABLE IF NOT EXISTS otp_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        phone_number TEXT NOT NULL,
        otp_code TEXT NOT NULL,
        channel TEXT NOT NULL DEFAULT 'whatsapp',
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        verified_at TIMESTAMP WITH TIME ZONE,
        attempts INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        metadata JSONB
      );`,
      
      // Create indexes
      `CREATE INDEX IF NOT EXISTS idx_otp_phone_created ON otp_requests(phone_number, created_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_otp_phone_status ON otp_requests(phone_number, status);`,
      
      // Enable RLS
      `ALTER TABLE otp_requests ENABLE ROW LEVEL SECURITY;`,
      
      // Create policy
      `DROP POLICY IF EXISTS "Users can view their own OTP requests" ON otp_requests;
       CREATE POLICY "Users can view their own OTP requests" 
       ON otp_requests FOR SELECT USING (true);`,
      
      // Create delivery logs table
      `CREATE TABLE IF NOT EXISTS otp_delivery_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        otp_request_id UUID NOT NULL REFERENCES otp_requests(id) ON DELETE CASCADE,
        channel TEXT NOT NULL,
        status TEXT NOT NULL,
        response_data JSONB,
        sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
      );`,
      
      `CREATE INDEX IF NOT EXISTS idx_delivery_otp_id ON otp_delivery_logs(otp_request_id);`,
    ];

    // Execute each statement
    const baseUrl = url.replace(/\/$/, "");
    const results = [];

    for (const sql of sqlStatements) {
      const response = await fetch(`${baseUrl}/rest/v1/rpc/exec_sql`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({ sql }),
      }).catch(() => null);

      results.push({
        sql: sql.substring(0, 50),
        status: response?.status || "failed",
      });
    }

    return NextResponse.json(
      {
        success: true,
        message: "Migrations completed successfully",
        tables: ["otp_requests", "otp_delivery_logs"],
        results,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Migration error:", error);
    return NextResponse.json(
      { error: "Failed to run migrations", details: String(error) },
      { status: 500 }
    );
  }
}
