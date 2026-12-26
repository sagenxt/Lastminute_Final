# OTP Integration Testing Guide

## Overview
This guide covers testing the WhatsApp OTP integration with 360dialog API for the Lastminute Bakery application.

## Prerequisites
- Application running: `npm run dev`
- 360dialog API key configured in `.env.local`
- Maama Bakers phone number registered: +91 95424 68575
- OTP template status: Check approval status in 360dialog dashboard

## OTP Template Status
- **Template Name:** `otp_verification`
- **Category:** AUTHENTICATION
- **Language:** English
- **Button:** COPY_CODE
- **Current Status:** PENDING (approval required)
- **Environment Flag:** `WHATSAPP_OTP_TEMPLATE_APPROVED`

**Note:** Real messages won't send until template is APPROVED. In development mode, OTP code is logged to console.

## Testing Endpoints

### 1. Request OTP
Sends OTP to customer's WhatsApp

```bash
curl -X POST http://localhost:3000/api/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543210"}'
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "OTP sent successfully",
  "phone": "919876543210",
  "expiresIn": 300,
  "isDevelopment": true,
  "code": "123456"
}
```

**Error Responses:**
- `400`: Rate limit exceeded (3 resends per hour)
- `400`: Phone number already has valid OTP (60-second cooldown)
- `400`: Invalid phone number

### 2. Verify OTP
Verifies the OTP code entered by customer

```bash
curl -X POST http://localhost:3000/api/auth/otp/verify \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543210","otp":"123456"}'
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "OTP verified successfully",
  "phone": "919876543210"
}
```

**Error Responses:**
- `400`: Invalid OTP code
- `400`: Max verification attempts exceeded (3 attempts)
- `400`: OTP expired
- `400`: No OTP found for this phone

## Rate Limiting Rules

| Rule | Limit | Period |
|------|-------|--------|
| OTP Requests | 3 | 1 hour |
| Verification Attempts | 3 | Per OTP |
| Resend Cooldown | 60 seconds | Between requests |
| OTP Expiry | 5 minutes | From creation |

## Development vs. Production

### Development Mode (NODE_ENV=development)
- OTP code is **logged to console**
- Example: `🔐 OTP for 919876543210: 123456`
- Messages are **NOT sent** to 360dialog
- Useful for testing without approval

### Production Mode (Requires WHATSAPP_OTP_TEMPLATE_APPROVED=true)
- OTP code is **NOT logged** anywhere
- Messages are **sent** via 360dialog
- Requires template APPROVED status
- Logs sent via WhatsApp only

## Integration with Login Flow

### In page.tsx (Customer Login)
```tsx
// 1. Request OTP
const response = await fetch('/api/auth/otp/request', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ phoneNumber: customerPhone })
});

// 2. Show OTP input screen
// 3. Verify OTP
const verifyResponse = await fetch('/api/auth/otp/verify', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    phoneNumber: customerPhone, 
    otp: userEnteredOtp 
  })
});

if (verifyResponse.ok) {
  // 4. Create Supabase session / sign in
}
```

## Database Schema

### otp_requests Table
```sql
- id: UUID (primary key)
- phone_number: TEXT (indexed)
- otp_code: TEXT
- channel: TEXT ('whatsapp' | 'sms' | 'email')
- created_at: TIMESTAMP
- expires_at: TIMESTAMP
- verified_at: TIMESTAMP (NULL until verified)
- attempts: INTEGER (0-3)
- status: TEXT ('pending' | 'verified' | 'expired' | 'failed')
- metadata: JSONB (delivery details, etc.)
```

### otp_delivery_logs Table
```sql
- id: UUID (primary key)
- otp_request_id: UUID (foreign key)
- channel: TEXT ('whatsapp')
- status: TEXT ('sent' | 'failed' | 'bounced')
- response_data: JSONB (360dialog response)
- sent_at: TIMESTAMP
```

## Running the Migration

Execute in Supabase SQL Editor:
```bash
# Copy contents of MIGRATIONS_OTP.sql
# Paste into Supabase > SQL Editor
# Run all statements
```

## Troubleshooting

### "Invalid OAuth access token" Error
- **Cause:** Wrong auth header or invalid key
- **Fix:** Verify `WHATSAPP_API_KEY` and header is `D360-API-KEY` (not `Authorization`)

### "Template not found" Error (#132001)
- **Cause:** Template name doesn't match or not approved
- **Fix:** Verify template name is exactly `otp_verification` (case-sensitive)

### "Invalid phone number" Error
- **Cause:** Phone format incorrect
- **Fix:** Use format without +/- (e.g., 919876543210)

### No OTP received in WhatsApp
- **Cause 1:** Template not APPROVED in 360dialog
- **Cause 2:** Development mode (check console for code)
- **Cause 3:** Phone number not registered
- **Fix:** Verify template status in 360dialog dashboard

### Rate limit exceeded
- **Cause:** More than 3 OTP requests in 1 hour
- **Fix:** Wait 1 hour or use different phone number

## Next Steps

1. **Await 360dialog Approval**
   - Check 360dialog dashboard for template approval
   - Once approved, set `WHATSAPP_OTP_TEMPLATE_APPROVED=true`

2. **End-to-End Testing**
   - Request OTP: `POST /api/auth/otp/request`
   - Verify message arrives in WhatsApp with COPY_CODE button
   - Verify OTP code appears in customer's WhatsApp
   - Confirm message delivery status in 360dialog logs

3. **Integration Testing**
   - Add OTP screen to customer login flow
   - Test full authentication flow
   - Add login attempt rate limiting (5 attempts per 5 minutes)

4. **Production Deployment**
   - Set `WHATSAPP_OTP_TEMPLATE_APPROVED=true` in production `.env`
   - Deploy and monitor 360dialog API responses
   - Set up webhook to handle incoming messages

## API Reference

### Request OTP Endpoint
- **URL:** `POST /api/auth/otp/request`
- **Auth:** None (public)
- **Body:** `{ phoneNumber: string }`
- **Response:** `{ success: boolean, message: string, phone: string, expiresIn: number, isDevelopment?: boolean, code?: string }`

### Verify OTP Endpoint
- **URL:** `POST /api/auth/otp/verify`
- **Auth:** None (public)
- **Body:** `{ phoneNumber: string, otp: string }`
- **Response:** `{ success: boolean, message: string, phone: string }`

### WhatsApp OTP Template Details
- **Provider:** 360dialog Business API
- **Base URL:** `https://waba-v2.360dialog.io`
- **Auth Header:** `D360-API-KEY: <your-api-key>`
- **Phone:** +91 95424 68575 (919542468575)
- **Template:** `otp_verification`
- **Endpoint:** `POST /messages`

## Files Created

1. `/src/lib/otp-service.ts` - Core OTP logic
2. `/src/app/api/auth/otp/request/route.ts` - Request OTP endpoint
3. `/src/app/api/auth/otp/verify/route.ts` - Verify OTP endpoint
4. `/src/lib/whatsapp.ts` - 360dialog API client
5. `/MIGRATIONS_OTP.sql` - Database schema
6. `/OTP_TESTING_GUIDE.md` - This file

## Support

For issues or questions:
1. Check console logs (development mode)
2. Verify `.env.local` configuration
3. Check 360dialog dashboard for API logs
4. Review this guide's troubleshooting section
