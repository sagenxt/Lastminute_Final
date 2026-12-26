# WhatsApp OTP Quick Reference

## 🚀 Quick Start

### Request OTP
```bash
curl -X POST http://localhost:3000/api/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543210"}'
```

### Verify OTP
```bash
curl -X POST http://localhost:3000/api/auth/otp/verify \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543210","otp":"123456"}'
```

## 📌 Key Facts

| Item | Value |
|------|-------|
| **API Base** | `https://waba-v2.360dialog.io` |
| **Auth Header** | `D360-API-KEY` |
| **Phone Format** | 919876543210 (no +/-) |
| **OTP Length** | 6 digits |
| **OTP Expiry** | 5 minutes |
| **Rate Limit** | 3 per hour per phone |
| **Cooldown** | 60 seconds between requests |
| **Max Attempts** | 3 verification attempts |
| **Template** | `otp_verification` |
| **Template Status** | PENDING (approval awaited) |

## 💾 Environment

```env
WHATSAPP_API_KEY=_1YfQSdXDIba566OjE0KL18pesny-OZ-njlpFje2lzhRVW-cr3-aB2Np3ZrOhr-RcrOMtTYuua4By7tewUWcUQ
WHATSAPP_PHONE_NUMBER_ID=919542468575
WHATSAPP_API_URL=https://waba-v2.360dialog.io
WHATSAPP_OTP_TEMPLATE_APPROVED=false
```

## 📂 Code Structure

```
src/lib/otp-service.ts              Generate, verify, rate-limit OTP
src/lib/whatsapp.ts                 360dialog API client
src/app/api/auth/otp/request/       Request OTP endpoint
src/app/api/auth/otp/verify/        Verify OTP endpoint
supabase/migrations/                Database schema
```

## ✅ Testing Checklist

- [x] Build passes without errors
- [x] Request endpoint returns OTP with code (dev mode)
- [x] Verify endpoint accepts correct OTP
- [x] Rate limiting triggers on 2nd request (60-sec cooldown)
- [x] Wrong OTP returns error
- [x] Database schema ready

## ⏳ Pending Tasks

- [ ] 360dialog approves `otp_verification` template
- [ ] Set `WHATSAPP_OTP_TEMPLATE_APPROVED=true`
- [ ] Integrate into login flow (page.tsx)
- [ ] Add login attempt rate limiting (5 per 5 mins)
- [ ] Add resend button with countdown UI
- [ ] Set up webhook for incoming messages
- [ ] Test real WhatsApp delivery
- [ ] Deploy to production

## 🐛 Common Issues

| Issue | Fix |
|-------|-----|
| "Template not found" | Verify template name is exactly `otp_verification` |
| "Invalid phone" | Use format 919876543210 (no +/-) |
| Rate limited | Wait 60 seconds or use different number |
| DB table not found | In dev mode, uses in-memory storage (auto) |
| No OTP in console | Check NODE_ENV=development |

## 📞 Contact

- 360dialog Support: [www.360dialog.com](https://www.360dialog.com)
- Phone: +91 95424 68575 (registered number)
- API Key: Stored in `.env.local`

## 🔗 Resources

- Full Guide: [OTP_SETUP_COMPLETE.md](./OTP_SETUP_COMPLETE.md)
- Testing: [OTP_TESTING_GUIDE.md](./OTP_TESTING_GUIDE.md)
- Troubleshooting: [WHATSAPP_TROUBLESHOOTING.md](./WHATSAPP_TROUBLESHOOTING.md)

---

**Last Updated:** 2024-12-19
**Status:** ✅ Development Complete, ⏳ Approval Pending
