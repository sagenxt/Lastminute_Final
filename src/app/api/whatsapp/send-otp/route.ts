import { NextResponse } from "next/server";
import { whatsappClient } from "@/lib/whatsapp";

/**
 * Send OTP via WhatsApp
 * POST /api/whatsapp/send-otp
 * Body: { phoneNumber: string, otp: string }
 */
export async function POST(request: Request) {
  try {
    const { phoneNumber, otp } = await request.json();

    if (!phoneNumber || !otp) {
      return NextResponse.json(
        { error: "Missing phoneNumber or otp" },
        { status: 400 }
      );
    }

    // Validate OTP format (6 digits)
    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { error: "OTP must be 6 digits" },
        { status: 400 }
      );
    }

    console.log(`📱 Sending OTP to ${phoneNumber}`);

    const result = await whatsappClient.sendOTP(phoneNumber, otp);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Failed to send OTP" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      message: "OTP sent successfully",
    });
  } catch (error) {
    console.error("Send OTP error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
