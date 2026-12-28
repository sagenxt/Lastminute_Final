#!/bin/bash
# WhatsApp Integration Quick Start
# This script helps test the WhatsApp Business API integration

set -e

echo "🚀 WhatsApp Integration - Quick Start Guide"
echo "==========================================="
echo ""

# Check environment
echo "1️⃣  Checking Environment Setup..."
if [ ! -f ".env.local" ]; then
  echo "❌ .env.local not found!"
  exit 1
fi

# Parse env vars
source .env.local 2>/dev/null || true

DELIVERY_MODE="${WHATSAPP_DELIVERY_MODE:-disabled}"
echo "   ✓ Current delivery mode: $DELIVERY_MODE"

if [ "$DELIVERY_MODE" = "disabled" ]; then
  echo "   ℹ️  Running in disabled mode (messages logged to console)"
  echo "   💡 To enable, set WHATSAPP_DELIVERY_MODE=twilio or meta"
elif [ "$DELIVERY_MODE" = "twilio" ]; then
  if [ -z "$TWILIO_ACCOUNT_SID" ]; then
    echo "   ❌ Twilio credentials not configured!"
    echo "   Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN to .env.local"
    exit 1
  fi
  echo "   ✓ Twilio configured"
elif [ "$DELIVERY_MODE" = "meta" ]; then
  if [ -z "$WHATSAPP_BUSINESS_ACCOUNT_ID" ]; then
    echo "   ❌ Meta credentials not configured!"
    echo "   Add WHATSAPP_BUSINESS_ACCOUNT_ID, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_BUSINESS_API_TOKEN to .env.local"
    exit 1
  fi
  echo "   ✓ Meta API configured"
fi

echo ""
echo "2️⃣  Checking if dev server is running..."
if ! curl -s http://localhost:3000 > /dev/null 2>&1; then
  echo "❌ Dev server not running!"
  echo "   Start it with: npm run dev"
  exit 1
fi
echo "   ✓ Dev server is running"

echo ""
echo "3️⃣  Available Test Endpoints:"
echo ""
echo "   🧪 Test Message Endpoint:"
echo "   curl -X POST http://localhost:3000/api/whatsapp/test \\"
echo "     -H 'Content-Type: application/json' \\"
echo "     -H 'Authorization: Bearer YOUR_TOKEN' \\"
echo "     -d '{\"phone_number\": \"9876543210\"}'"
echo ""
echo "   📋 Send Quotation:"
echo "   curl -X POST http://localhost:3000/api/admin/preorders/{preorder-id}/approve \\"
echo "     -H 'Content-Type: application/json' \\"
echo "     -H 'Authorization: Bearer YOUR_TOKEN' \\"
echo "     -d '{"
echo "       \"quotation_amount\": 50000,"
echo "       \"send_whatsapp\": true"
echo "     }'"
echo ""
echo "   📤 Send WhatsApp Message:"
echo "   curl -X POST http://localhost:3000/api/whatsapp/send \\"
echo "     -H 'Content-Type: application/json' \\"
echo "     -H 'Authorization: Bearer YOUR_TOKEN' \\"
echo "     -d '{"
echo "       \"preorder_id\": \"uuid-here\","
echo "       \"message_type\": \"quotation_ready\""
echo "     }'"
echo ""

echo "4️⃣  View Audit Logs:"
echo ""
echo "   📊 Query WhatsApp messages:"
echo "   npx supabase db query --local 'SELECT * FROM whatsapp_audit_log ORDER BY sent_at DESC LIMIT 10;'"
echo ""

echo "5️⃣  Configuration Examples:"
echo ""
echo "   📝 For LOCAL TESTING (messages logged to console):"
echo "   WHATSAPP_DELIVERY_MODE=disabled"
echo ""
echo "   📱 For TWILIO:"
echo "   WHATSAPP_DELIVERY_MODE=twilio"
echo "   TWILIO_ACCOUNT_SID=your_sid"
echo "   TWILIO_AUTH_TOKEN=your_token"
echo "   TWILIO_WHATSAPP_NUMBER=whatsapp:+1415552671"
echo ""
echo "   📲 For META BUSINESS API:"
echo "   WHATSAPP_DELIVERY_MODE=meta"
echo "   WHATSAPP_BUSINESS_ACCOUNT_ID=your_account_id"
echo "   WHATSAPP_PHONE_NUMBER_ID=your_phone_id"
echo "   WHATSAPP_BUSINESS_API_TOKEN=your_token"
echo ""

echo "6️⃣  Message Types Supported:"
echo "   • quotation_ready - Quotation ready for approval"
echo "   • order_confirmed - Order confirmed with pickup details"
echo "   • ready_for_pickup - Order is ready for customer"
echo "   • payment_reminder - Balance payment due"
echo ""

echo "✅ Setup verification complete!"
echo ""
echo "📚 Documentation: See WHATSAPP_INTEGRATION_PREORDER.md"
echo "🚀 You're ready to start testing!"
echo ""
