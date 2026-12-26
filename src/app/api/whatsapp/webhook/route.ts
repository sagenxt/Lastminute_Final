import { NextResponse } from "next/server";
import { whatsappClient } from "@/lib/whatsapp";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * 360dialog Webhook Handler
 * Receives messages from customers and delivery status updates
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Check webhook status/health
    if (body.type === "message_template_status_update") {
      console.log("Template status update:", body);
      return NextResponse.json({ status: "ok" }, { status: 200 });
    }

    if (body.type === "message_template_category_update") {
      console.log("Template category update:", body);
      return NextResponse.json({ status: "ok" }, { status: 200 });
    }

    // Handle incoming messages
    if (body.type !== "message") {
      return NextResponse.json({ status: "ok" }, { status: 200 });
    }

    // Extract message from 360dialog webhook
    const message = whatsappClient.parseIncomingMessage(body);

    if (!message) {
      return NextResponse.json({ status: "ok" }, { status: 200 });
    }

    console.log("📱 Incoming WhatsApp message from 360dialog:", message);

    // Store in database for reference
    const supabase = await createSupabaseServerClient();
    
    await supabase.from("whatsapp_messages").insert({
      message_id: message.messageId,
      from_number: message.fromNumber,
      customer_name: message.customerName,
      message_type: message.messageType,
      message_text: message.messageText,
      received_at: new Date(parseInt(message.timestamp) * 1000).toISOString(),
      processed: false,
    }).catch(() => {
      // Table might not exist, that's ok
    });

    // Handle different message types
    if (message.messageType === "text" && message.messageText) {
      await handleTextMessage(message.fromNumber, message.messageText);
    } else if (message.messageType === "button") {
      console.log("Button reply from customer:", message);
    } else if (message.messageType === "interactive") {
      console.log("Interactive message from customer:", message);
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  } catch (error) {
    console.error("360dialog webhook error:", error);
    // Still return 200 to avoid retries
    return NextResponse.json({ status: "ok" }, { status: 200 });
  }
}

/**
 * Handle incoming text messages from customers
 */
async function handleTextMessage(phoneNumber: string, text: string) {
  // Examples of message handling:
  if (text.toLowerCase().includes("order status")) {
    await whatsappClient.sendTextMessage(
      phoneNumber,
      "Your order status will be sent shortly. Thank you for your patience!"
    );
  }

  if (text.toLowerCase().includes("help")) {
    await whatsappClient.sendTextMessage(
      phoneNumber,
      "How can we help?\n1. Order Status\n2. Contact Support\n3. Store Information\n\nReply with your choice"
    );
  }
}

