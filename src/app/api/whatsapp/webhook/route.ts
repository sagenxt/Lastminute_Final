import { NextResponse } from "next/server";
import { whatsappClient } from "@/lib/whatsapp";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Webhook GET - Meta sends verification challenge
 * Required for setting up webhook in Meta App Dashboard
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || "verify_token";

  if (mode === "subscribe" && token === verifyToken) {
    console.log("✅ WhatsApp webhook verified");
    return new Response(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "Webhook verification failed" }, { status: 403 });
}

/**
 * Webhook POST - Meta sends incoming messages
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Acknowledge receipt immediately
    // (Meta needs 200 response within 30 seconds)

    // Extract message from webhook payload
    const message = whatsappClient.parseIncomingMessage(body);

    if (!message) {
      // Not a message event, just acknowledge
      return NextResponse.json({ received: true }, { status: 200 });
    }

    console.log("📱 Incoming WhatsApp message:", message);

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
    });

    // Handle different message types
    if (message.messageType === "text") {
      await handleTextMessage(message.fromNumber, message.messageText);
    } else if (message.messageType === "button") {
      // Handle button replies from templates
      console.log("Button reply:", message);
    } else if (message.messageType === "interactive") {
      // Handle interactive messages
      console.log("Interactive message:", message);
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error("Webhook error:", error);
    // Still return 200 to avoid retries
    return NextResponse.json({ received: true }, { status: 200 });
  }
}

/**
 * Handle incoming text messages from customers
 */
async function handleTextMessage(phoneNumber: string, text: string) {
  // Examples of message handling:
  if (text.toLowerCase().includes("order status")) {
    // Send latest order status
    await whatsappClient.sendTextMessage(
      phoneNumber,
      "Your latest order status will be sent shortly. Thank you for waiting!"
    );
  }

  if (text.toLowerCase().includes("help")) {
    // Send help menu
    await whatsappClient.sendTextMessage(
      phoneNumber,
      "How can we help?\n1. Order Status\n2. Contact Support\n3. Return Policy\n\nReply with your choice"
    );
  }
}
