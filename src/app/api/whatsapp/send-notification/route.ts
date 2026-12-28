import { NextResponse } from "next/server";
import { whatsappClient } from "@/lib/whatsapp";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Send order notifications via WhatsApp
 * POST /api/whatsapp/send-notification
 * Body: { phoneNumber: string, type: "confirmation" | "status_update", orderId: string, ... }
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { phoneNumber, type, orderId, totalAmount, status } = body;

    if (!phoneNumber || !type || !orderId) {
      return NextResponse.json(
        { error: "Missing required fields: phoneNumber, type, orderId" },
        { status: 400 }
      );
    }

    console.log(`📱 Sending WhatsApp notification: ${type} to ${phoneNumber}`);

    let result;

    switch (type) {
      case "confirmation":
        if (!totalAmount) {
          return NextResponse.json(
            { error: "Missing totalAmount for confirmation" },
            { status: 400 }
          );
        }
        result = await whatsappClient.sendOrderConfirmation(
          phoneNumber,
          orderId,
          totalAmount
        );
        break;

      case "status_update":
        if (!status) {
          return NextResponse.json(
            { error: "Missing status for status_update" },
            { status: 400 }
          );
        }
        result = await whatsappClient.sendOrderStatusUpdate(
          phoneNumber,
          orderId,
          status
        );
        break;

      default:
        return NextResponse.json(
          { error: `Unknown notification type: ${type}` },
          { status: 400 }
        );
    }

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Failed to send notification" },
        { status: 500 }
      );
    }

    // Log in database
    const supabase = await createSupabaseServerClient();
    await supabase.from("whatsapp_notifications").insert({
      type,
      order_id: orderId,
      phone_number: phoneNumber,
      message_id: result.messageId,
      status: "sent",
      sent_at: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      type,
      orderId,
    });
  } catch (error) {
    console.error("Send notification error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
