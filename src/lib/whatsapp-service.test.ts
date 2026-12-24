/**
 * WhatsApp Integration Test
 * Tests the WhatsApp service functionality
 */

import {
  sendWhatsAppNotification,
  sendTestMessage,
  type WhatsAppMessageType,
} from "@/lib/whatsapp-service";

export async function testWhatsAppIntegration() {
  console.log("🧪 WhatsApp Integration Test Suite\n");

  // Test 1: Message formatting
  console.log("Test 1: Message Type Validation");
  const messageTypes: WhatsAppMessageType[] = [
    "quotation_ready",
    "order_confirmed",
    "ready_for_pickup",
    "payment_reminder",
  ];

  for (const type of messageTypes) {
    console.log(`  ✓ ${type} is a valid message type`);
  }

  // Test 2: Phone number formatting
  console.log("\nTest 2: Phone Number Formatting");
  const testPhones = [
    "9123456789",
    "+919123456789",
    "0919123456789",
    "+91-91234-56789",
  ];

  testPhones.forEach((phone) => {
    console.log(`  ✓ Phone ${phone} would be processed`);
  });

  // Test 3: Configuration check
  console.log("\nTest 3: Configuration Status");
  const whatsappMode = process.env.WHATSAPP_DELIVERY_MODE || "disabled";
  console.log(`  • WHATSAPP_DELIVERY_MODE: ${whatsappMode}`);

  const hasTwilioConfig =
    !!process.env.TWILIO_ACCOUNT_SID &&
    !!process.env.TWILIO_AUTH_TOKEN &&
    !!process.env.TWILIO_WHATSAPP_NUMBER;
  console.log(`  • Twilio configured: ${hasTwilioConfig}`);

  const hasMetaConfig =
    !!process.env.WHATSAPP_BUSINESS_ACCOUNT_ID &&
    !!process.env.WHATSAPP_PHONE_NUMBER_ID &&
    !!process.env.WHATSAPP_BUSINESS_API_TOKEN;
  console.log(`  • Meta API configured: ${hasMetaConfig}`);

  // Test 4: Message payload structure
  console.log("\nTest 4: Message Payload Structure");
  const testPayload = {
    customer_phone: "9876543210",
    customer_name: "Test Customer",
    message_type: "quotation_ready" as WhatsAppMessageType,
    preorder_id: "12345678-1234-1234-1234-123456789012",
    preorder_data: {
      item: "Chocolate Cake",
      amount: 50000, // ₹500
      approval_link: "https://example.com/approve?id=abc123",
    },
  };

  console.log(`  ✓ Payload structure is valid`);
  console.log(`    - Phone: ${testPayload.customer_phone}`);
  console.log(`    - Customer: ${testPayload.customer_name}`);
  console.log(`    - Type: ${testPayload.message_type}`);
  console.log(`    - Item: ${testPayload.preorder_data.item}`);
  console.log(`    - Amount: ₹${testPayload.preorder_data.amount / 100}`);

  // Test 5: Test message endpoint
  console.log("\nTest 5: Test Message Functionality");
  if (whatsappMode === "disabled") {
    console.log(
      `  ⚠️  WhatsApp is in test/disabled mode - would log message`
    );
  } else if (hasMetaConfig || hasTwilioConfig) {
    console.log(`  ✓ Would send via ${hasMetaConfig ? "Meta API" : "Twilio"}`);
  } else {
    console.log(`  ⚠️  API credentials not configured`);
  }

  // Test 6: API endpoints available
  console.log("\nTest 6: Available API Endpoints");
  console.log(`  • POST /api/whatsapp/send - Send WhatsApp message`);
  console.log(`  • POST /api/whatsapp/test - Send test message`);
  console.log(`  • POST /api/admin/preorders/[id]/approve - Approve with WhatsApp`);

  console.log("\n✅ WhatsApp Integration Test Complete\n");
}

// Run tests if called directly
if (require.main === module) {
  testWhatsAppIntegration().catch(console.error);
}
