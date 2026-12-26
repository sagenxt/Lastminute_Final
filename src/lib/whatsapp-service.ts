import { createClient } from "@supabase/supabase-js";

export type WhatsAppMessageType = 
  | "quotation_ready" 
  | "order_confirmed" 
  | "ready_for_pickup" 
  | "payment_reminder";

export interface WhatsAppMessagePayload {
  customer_phone: string;
  customer_name: string;
  message_type: WhatsAppMessageType;
  preorder_id: string;
  preorder_data: {
    item?: string;
    amount?: number;
    approval_link?: string;
    pickup_date?: string;
    pickup_time?: string;
    branch_name?: string;
    order_id?: string;
    balance_amount?: number;
  };
}

export interface WhatsAppSendResult {
  success: boolean;
  message_id?: string;
  status?: string;
  error?: string;
}

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Missing Supabase credentials for WhatsApp service");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function formatPhoneNumber(phone: string): string {
  // Remove any non-digit characters
  let cleaned = phone.replace(/\D/g, "");
  
  // If it starts with 0 (India), remove it
  if (cleaned.startsWith("0")) {
    cleaned = cleaned.substring(1);
  }
  
  // If it doesn't start with country code, assume India (+91)
  if (!cleaned.startsWith("91") && cleaned.length === 10) {
    cleaned = "91" + cleaned;
  }
  
  return cleaned;
}

async function sendTwilioMessage(
  phoneNumber: string,
  message: string,
  preorderId: string
): Promise<WhatsAppSendResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER;

  if (!accountSid || !authToken || !fromNumber) {
    return {
      success: false,
      error: "Twilio credentials not configured",
    };
  }

  try {
    const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
    const formData = new URLSearchParams();
    formData.append("From", fromNumber);
    formData.append("To", `whatsapp:+${phoneNumber}`);
    formData.append("Body", message);

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData,
      }
    );

    const data = (await response.json()) as { sid?: string; error_code?: string; error_message?: string };

    if (response.ok && data.sid) {
      await logWhatsAppMessage(preorderId, phoneNumber, "sent", data.sid, message);
      return {
        success: true,
        message_id: data.sid,
        status: "sent",
      };
    }

    const errorMsg = data.error_message || "Failed to send message";
    await logWhatsAppMessage(preorderId, phoneNumber, "failed", null, message, errorMsg);
    return {
      success: false,
      error: errorMsg,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    await logWhatsAppMessage(
      preorderId,
      phoneNumber,
      "failed",
      null,
      message,
      errorMessage
    );
    return {
      success: false,
      error: errorMessage,
    };
  }
}

async function sendMetaMessage(
  phoneNumber: string,
  message: string,
  preorderId: string
): Promise<WhatsAppSendResult> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const businessAccountId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID;
  const accessToken = process.env.WHATSAPP_BUSINESS_API_TOKEN;

  if (!phoneNumberId || !businessAccountId || !accessToken) {
    return {
      success: false,
      error: "Meta WhatsApp API credentials not configured",
    };
  }

  try {
    const formattedPhone = formatPhoneNumber(phoneNumber);
    
    const response = await fetch(
      `https://graph.instagram.com/v18.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: formattedPhone,
          type: "text",
          text: {
            body: message,
          },
        }),
      }
    );

    const data = (await response.json()) as { 
      messages?: { id?: string }[]; 
      error?: { message?: string };
    };

    if (response.ok && data.messages?.[0]?.id) {
      await logWhatsAppMessage(
        preorderId,
        phoneNumber,
        "sent",
        data.messages[0].id,
        message
      );
      return {
        success: true,
        message_id: data.messages[0].id,
        status: "sent",
      };
    }

    const errorMsg = data.error?.message || "Failed to send message via Meta API";
    await logWhatsAppMessage(
      preorderId,
      phoneNumber,
      "failed",
      null,
      message,
      errorMsg
    );
    return {
      success: false,
      error: errorMsg,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    await logWhatsAppMessage(
      preorderId,
      phoneNumber,
      "failed",
      null,
      message,
      errorMessage
    );
    return {
      success: false,
      error: errorMessage,
    };
  }
}

async function logWhatsAppMessage(
  preorderId: string,
  phone: string,
  status: "sent" | "failed" | "pending",
  messageId: string | null,
  messageText: string,
  errorDetails?: string
): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    
    // Insert into whatsapp_audit_log table
    const { error } = await supabase
      .from("whatsapp_audit_log")
      .insert({
        preorder_id: preorderId,
        phone_number: phone,
        status: status,
        message_id: messageId,
        message_text: messageText,
        error_message: errorDetails || null,
        sent_at: new Date().toISOString(),
      });

    if (error) {
      console.error("Failed to log WhatsApp message:", error);
    }
  } catch (error) {
    console.error("Error logging WhatsApp message:", error);
  }
}

async function createInAppNotification(
  userId: string,
  preorderId: string,
  notificationType: string,
  title: string,
  message: string,
  actionUrl?: string
): Promise<void> {
  try {
    const supabase = getSupabaseClient();

    const { error } = await supabase
      .from("in_app_notifications")
      .insert({
        recipient_user_id: userId,
        related_preorder_id: preorderId,
        notification_type: notificationType,
        title: title,
        message: message,
        action_url: actionUrl || null,
        created_at: new Date().toISOString(),
      });

    if (error) {
      console.error("Failed to create in-app notification:", error);
    }
  } catch (error) {
    console.error("Error creating in-app notification:", error);
  }
}

export async function sendWhatsAppNotification(
  payload: WhatsAppMessagePayload,
  userId?: string
): Promise<WhatsAppSendResult> {
  const { customer_phone, customer_name, message_type, preorder_id, preorder_data } = payload;

  let message = "";
  let title = "";
  let notificationMessage = "";

  switch (message_type) {
    case "quotation_ready":
      title = "Quotation Ready";
      message = `Hi ${customer_name}, your quotation for ${preorder_data.item || "your order"} is ready! ₹${
        preorder_data.amount || 0
      }\n\n${preorder_data.approval_link || "Check your app for details."}\n\nThank you! 🙏`;
      notificationMessage = `Your quotation for ${preorder_data.item} is ready for ₹${preorder_data.amount}`;
      break;

    case "order_confirmed":
      title = "Order Confirmed ✓";
      message = `Order confirmed! 🎉\n\nPickup: ${preorder_data.pickup_date} at ${preorder_data.pickup_time}\nBranch: ${
        preorder_data.branch_name || "Your selected branch"
      }\nRef: ${preorder_data.order_id || preorder_id}\n\nThank you! 🙏`;
      notificationMessage = `Your order is confirmed. Pickup on ${preorder_data.pickup_date} at ${preorder_data.pickup_time}`;
      break;

    case "ready_for_pickup":
      title = "Ready for Pickup";
      message = `Your order is ready! 🎁\n\nPickup at ${preorder_data.pickup_time} today at ${
        preorder_data.branch_name || "your branch"
      }\n\nThank you! 🙏`;
      notificationMessage = `Your order is ready for pickup at ${preorder_data.pickup_time}`;
      break;

    case "payment_reminder":
      title = "Payment Due";
      message = `Balance payment of ₹${preorder_data.balance_amount || 0} is due at pickup.\n\nThank you! 🙏`;
      notificationMessage = `Balance payment of ₹${preorder_data.balance_amount} is due at pickup`;
      break;
  }

  const formattedPhone = formatPhoneNumber(customer_phone);

  // Determine which delivery method to use
  const useMetaApi = process.env.WHATSAPP_DELIVERY_MODE === "meta";
  const useTwilio = process.env.WHATSAPP_DELIVERY_MODE === "twilio";

  let result: WhatsAppSendResult;

  if (useMetaApi) {
    result = await sendMetaMessage(formattedPhone, message, preorder_id);
  } else if (useTwilio) {
    result = await sendTwilioMessage(formattedPhone, message, preorder_id);
  } else {
    // Default fallback or test mode
    console.log(
      `[WhatsApp Test Mode] Would send to ${customer_phone}:\n${message}`
    );
    result = {
      success: true,
      message_id: `test-${Date.now()}`,
      status: "test",
    };
    await logWhatsAppMessage(preorder_id, customer_phone, "pending", result.message_id, message, "Test mode - not sent");
  }

  // Create in-app notification as fallback
  if (userId) {
    await createInAppNotification(
      userId,
      preorder_id,
      message_type,
      title,
      notificationMessage
    );
  }

  return result;
}

export async function sendTestMessage(phoneNumber: string): Promise<WhatsAppSendResult> {
  const testMessage = `Test message from Lastminute Business App 🧪\n\nIf you received this, WhatsApp integration is working! ✓`;
  
  const formattedPhone = formatPhoneNumber(phoneNumber);
  const testPreorderId = `test-${Date.now()}`;

  const useMetaApi = process.env.WHATSAPP_DELIVERY_MODE === "meta";
  const useTwilio = process.env.WHATSAPP_DELIVERY_MODE === "twilio";

  if (useMetaApi) {
    return sendMetaMessage(formattedPhone, testMessage, testPreorderId);
  } else if (useTwilio) {
    return sendTwilioMessage(formattedPhone, testMessage, testPreorderId);
  } else {
    console.log(`[WhatsApp Test] Would send: ${testMessage}`);
    return {
      success: true,
      message_id: `test-${Date.now()}`,
      status: "test",
    };
  }
}
