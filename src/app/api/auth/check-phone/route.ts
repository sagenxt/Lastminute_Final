import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Check if a phone number is already registered
 * POST /api/auth/check-phone
 * Body: { phoneNumber: string }
 */
export async function POST(request: Request) {
  try {
    const { phoneNumber } = await request.json();

    if (!phoneNumber) {
      return NextResponse.json(
        { error: "Phone number is required" },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();

    // Format phone number
    const cleaned = phoneNumber.replace(/\D/g, "");
    const formattedPhone = cleaned.length === 10 ? `+91${cleaned}` : `+${cleaned}`;

    // Check if phone exists in profiles table
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("id, display_name")
      .eq("phone", formattedPhone)
      .single();

    if (error && error.code !== "PGRST116") {
      // PGRST116 = no rows found (expected)
      console.error("Error checking phone:", error);
      return NextResponse.json(
        { error: "Failed to check phone number" },
        { status: 500 }
      );
    }

    if (profile) {
      return NextResponse.json(
        {
          exists: true,
          message: `Phone number already registered to ${profile.display_name}`,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { exists: false, message: "Phone number is available" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Check phone error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
