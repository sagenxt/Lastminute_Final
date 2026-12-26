import { NextResponse } from "next/server";
import { otpService } from "@/lib/otp-service";

/**
 * Verify OTP code
 * POST /api/auth/otp/verify
 * Body: { phoneNumber: string, otp: string }
 */
export async function POST(request: Request) {
  try {
    const { phoneNumber, otp } = await request.json();

    if (!phoneNumber || !otp) {
      return NextResponse.json(
        { error: "Phone number and OTP are required" },
        { status: 400 }
      );
    }

    const result = await otpService.verifyOTP(phoneNumber, otp);

    return NextResponse.json(result, {
      status: result.success ? 200 : 400,
    });
  } catch (error) {
    console.error("OTP verification error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
