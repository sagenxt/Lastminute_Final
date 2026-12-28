import { NextResponse } from "next/server";
import { otpService } from "@/lib/otp-service";

/**
 * Request OTP for phone number
 * POST /api/auth/otp/request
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

    const isDev = process.env.NODE_ENV === "development";
    const result = await otpService.requestOTP(phoneNumber, isDev);

    return NextResponse.json(result, {
      status: result.success ? 200 : 400,
    });
  } catch (error) {
    console.error("OTP request error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
