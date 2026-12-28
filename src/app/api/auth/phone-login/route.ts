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

    const cleanedPhone = phone.startsWith("+") ? phone : `+91${phone}`;

    // For local/dev environment, accept hardcoded OTP
    if (process.env.NODE_ENV === "development") {
      if (otp !== "111111") {
        return NextResponse.json({ error: "Invalid OTP. Use 111111 for local dev." }, { status: 401 });
      }

      try {
        // In dev mode, create a temporary auth session using email
        // Generate a unique test email from the phone number
        const tempEmail = `phone_${cleanedPhone.replace(/[^\d]/g, "")}@test.lastminute.local`;
        
        // First, try to sign in with existing credentials
        let signInData;
        const { data: trySignIn, error: signInError } = await supabase.auth.signInWithPassword({
          email: tempEmail,
          password: "TempPass123!@#",
        });

        if (!signInError && trySignIn?.user) {
          // User exists and login succeeded
          return NextResponse.json({
            success: true,
            userId: trySignIn.user.id,
            email: trySignIn.user.email,
            phone: cleanedPhone,
            displayName: trySignIn.user.user_metadata?.display_name || `Customer ${cleanedPhone}`,
            role: trySignIn.user.user_metadata?.role || "customer",
            message: "OTP verified successfully",
          });
        }

        // If sign in failed, try to create a new user
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email: tempEmail,
          password: "TempPass123!@#",
          options: {
            data: {
              role: "customer",
              display_name: `Customer ${cleanedPhone}`,
              phone: cleanedPhone,
            },
          },
        });

        // If signup succeeds, we have a new user
        if (signUpData?.user) {
          return NextResponse.json({
            success: true,
            userId: signUpData.user.id,
            email: signUpData.user.email,
            phone: cleanedPhone,
            displayName: `Customer ${cleanedPhone}`,
            role: "customer",
            message: "OTP verified successfully",
          });
        }

        // If both failed, return error
        return NextResponse.json(
          { error: signUpError?.message || signInError?.message || "Failed to authenticate" },
          { status: 400 }
        );
      } catch (error) {
        return NextResponse.json({ 
          error: error instanceof Error ? error.message : "Authentication failed" 
        }, { status: 500 });
      }
    }

    // In production, would verify OTP with Supabase or WhatsApp
    try {
      const { error } = await supabase.auth.verifyOtp({
        phone,
        token: otp,
        type: "sms",
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 401 });
      }

      // Get the authenticated user
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        return NextResponse.json({ error: "User not found after OTP verification" }, { status: 500 });
      }

      return NextResponse.json({ 
        success: true, 
        userId: user.id,
        email: user.email,
        phone: user.phone,
        message: "OTP verified successfully" 
      });
    } catch (error) {
      return NextResponse.json({ 
        error: error instanceof Error ? error.message : "Verification failed" 
      }, { status: 500 });
    }
  }

  return NextResponse.json({ error: "Invalid step" }, { status: 400 });
}
