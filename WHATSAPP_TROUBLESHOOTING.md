# 360dialog WhatsApp Integration - Troubleshooting Guide

## 🚨 Common Issues & Solutions

### **Issue: 404 Not Found**

**Error Response:**
```json
{
  "meta": {
    "360dialog_trace_id": "...",
    "developer_message": "Not Found",
    "http_code": 404,
    "success": false
  }
}
```

**Possible Causes & Fixes:**

#### 1. **Phone Number Not Registered**
- ❌ Phone number not added to 360dialog account
- ✅ **Fix:** Log in to 360dialog dashboard → Phone Numbers → Add your number

#### 2. **Phone Number Not Approved**
- ❌ Phone pending approval (WhatsApp Business Verification)
- ✅ **Fix:** Complete phone number verification in 360dialog

#### 3. **Wrong API Endpoint**
- ❌ Using `https://waba.360dialog.io/v1/messages` without proper auth
- ✅ **Fix:** Ensure endpoint is correct and token is valid

#### 4. **Token Issues**
- ❌ Token expired or invalid
- ✅ **Fix:** Generate new token from 360dialog → API Tokens

#### 5. **Wrong Phone Format**
- ❌ Using `+919876543210` instead of `919876543210`
- ✅ **Fix:** Format: `country_code + number` (no + symbol)

---

## 🧪 Debug Steps

### **Step 1: Verify API Key**
```bash
curl https://waba.360dialog.io/v1/contacts \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Expected response: List of contacts

### **Step 2: Verify Phone Number Registration**
```bash
curl https://waba.360dialog.io/v1/settings/security \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Look for your phone number in the response

### **Step 3: Test Message Send**
```bash
curl -X POST https://waba.360dialog.io/v1/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -d '{
    "messaging_product": "whatsapp",
    "to": "919876543210",
    "type": "text",
    "text": {
      "preview_url": false,
      "body": "Hello from 360dialog"
    }
  }'
```

Expected response:
```json
{
  "meta": {
    "success": true,
    "http_code": 201
  },
  "messages": [
    {
      "id": "wamid.xxx"
    }
  ]
}
```

---

## ✅ Checklist for Successful Integration

- [ ] 360dialog account created
- [ ] API key generated
- [ ] Phone number added to account
- [ ] Phone number verified/approved
- [ ] Message templates created
  - `otp_verification` (parameter: {{1}})
  - `order_confirmation` (parameters: {{1}}, {{2}})
  - `order_status_update` (parameters: {{1}}, {{2}})
- [ ] Environment variables configured
  - `WHATSAPP_API_KEY`
  - `WHATSAPP_PHONE_NUMBER_ID` (11 digits with country code, no +)
  - `WHATSAPP_API_URL`
  - `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
- [ ] Dev server restarted
- [ ] Test OTP endpoint returns success
- [ ] Webhook configured in 360dialog

---

## 📱 Testing Your Phone Number

1. Add your personal WhatsApp number to 360dialog contacts
2. Send test message from `/api/whatsapp/send-otp` endpoint
3. Check your WhatsApp for message
4. If received ✅ - Integration working!

---

## 🔗 Useful Links

- 360dialog Dashboard: https://dashboard.360dialog.io
- API Documentation: https://developers.360dialog.com/docs
- WhatsApp Business API: https://www.whatsapp.com/business/api/

---

## 💡 Tips

- Always use latest API version
- Keep API key secure (use env variables)
- Monitor message delivery status via webhooks
- Test with templates first (more reliable than text messages)
- Implement retry logic for failed messages (already in code)
