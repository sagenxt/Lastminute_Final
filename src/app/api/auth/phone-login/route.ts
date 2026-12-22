import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const phoneLoginSchema = z.object({
  phone: z.string(),
  otp: z.string().optional(),
  step: z.enum(["request", "verify"]),
});

export async function POST(request: Request) {
  const body = phoneLoginSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { phone, otp, step } = body.data;
  const supabase = await createSupabaseServerClient();

  if (step === "request") {
    // TODO: Integrate with WhatsApp OTP API here
    // For now, local dev uses hardcoded OTP "111111"
    if (process.env.NODE_ENV === "development") {
      return NextResponse.json({ success: true, message: "OTP sent to your phone (local dev: use 111111)" });
    }

    // In production, would use Supabase auth or WhatsApp OTP
    const { error } = await supabase.auth.signInWithOtp({
      phone,
      options: { shouldCreateUser: false },
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ success: true, message: "OTP sent to your phone" });
  }

  if (step === "verify") {
    if (!otp) {
      return NextResponse.json({ error: "OTP is required" }, { status: 400 });
    }

    // TODO: Integrate with WhatsApp OTP verification here
    // For now, local dev accepts hardcoded OTP "111111"
    if (process.env.NODE_ENV === "development") {
      if (otp !== "111111") {
        return NextResponse.json({ error: "Invalid OTP. Use 111111 for local dev." }, { status: 401 });
      }

      // Find or create user with this phone number
      const cleanedPhone = phone.startsWith("+") ? phone : `+91${phone}`;
      
      try {
        // Try to find existing user by phone
        const result = await supabase.auth.admin.listUsers();
        const user = result.data?.users?.find((u) => u.phone === cleanedPhone);

        if (!user) {
          return NextResponse.json(
            { error: "No account found with this phone number. Please use email to sign up." },
            { status: 404 }
          );
        }

        // For local dev, we'll create a session by signing in with a workaround
        // Since we can't bypass OTP on Supabase, we'll use a custom approach:
        // Store the user ID in a temporary verification token and return it
        // The client will then need to complete the sign-in
        return NextResponse.json({
          success: true,
          userId: user.id,
          email: user.email,
          phone: user.phone,
          message: "OTP verified successfully",
        });
      } catch (error) {
        return NextResponse.json({ error: "Authentication failed" }, { status: 500 });
      }
    }

    // In production, would verify OTP with Supabase or WhatsApp
    const { error } = await supabase.auth.verifyOtp({
      phone,
      token: otp,
      type: "sms",
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json({ success: true, message: "OTP verified successfully" });
  }

  return NextResponse.json({ error: "Invalid step" }, { status: 400 });
}
