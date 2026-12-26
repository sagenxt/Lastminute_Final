# 🚀 Quick Startup Guide - Lastminute Bakery

## ✅ What's Running Now

Your Lastminute Bakery application is running locally at **http://localhost:3000**

### Application Status
- ✅ Next.js dev server running
- ✅ All OTP endpoints active
- ✅ WhatsApp integration ready
- ✅ Database ready (Supabase local)

---

## 🌐 Access Points

| URL | Purpose |
|-----|---------|
| http://localhost:3000 | Main application |
| http://localhost:3000/admin | Admin dashboard |
| http://localhost:3000/api/auth/otp/request | Request OTP endpoint |
| http://localhost:3000/api/auth/otp/verify | Verify OTP endpoint |

---

## 🧪 Quick Test OTP Endpoint

### Method 1: Using the Test Script
```bash
cd "/Users/vinodbandaru/Documents/Lastminute 2"
./test-otp.sh
```

### Method 2: Using curl

**Step 1: Request OTP**
```bash
curl -X POST http://localhost:3000/api/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543210"}'
```

**Response:**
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

**Step 2: Verify OTP**
```bash
curl -X POST http://localhost:3000/api/auth/otp/verify \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543210","otp":"123456"}'
```

**Response:**
```json
{
  "success": true,
  "message": "OTP verified successfully",
  "phone": "919876543210"
}
```

---

## 🔧 Available Commands

### Start Development Server
```bash
cd "/Users/vinodbandaru/Documents/Lastminute 2"
npm run dev
```

### Build for Production
```bash
npm run build
```

### View Server Logs
```bash
tail -f /tmp/dev.log
```

### Run OTP Test Script
```bash
./test-otp.sh
```

### Stop Server
```bash
# Press Ctrl+C in the terminal where npm run dev is running
```

---

## 📱 Browser Access

### Open in Browser
1. Open your web browser
2. Go to: **http://localhost:3000**
3. You should see the Lastminute Bakery app

### Admin Dashboard
1. Go to: **http://localhost:3000/admin**
2. Access admin features and preorders

---

## 🧪 Testing Features

### Test OTP with Different Phones
```bash
# Test with different phone number
curl -X POST http://localhost:3000/api/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543211"}'
```

### Test Rate Limiting
```bash
# Request 1: Success
curl -X POST http://localhost:3000/api/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543212"}'

# Request 2 (within 60 seconds): Should fail with rate limit error
curl -X POST http://localhost:3000/api/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543212"}'
```

### Test Invalid Phone
```bash
# Should return error
curl -X POST http://localhost:3000/api/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"1234"}'
```

### Test Wrong OTP
```bash
# Request OTP
curl -X POST http://localhost:3000/api/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543213"}'

# Verify with wrong code (should fail)
curl -X POST http://localhost:3000/api/auth/otp/verify \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543213","otp":"000000"}'
```

---

## 📊 API Endpoints Overview

### OTP Endpoints ✅
- `POST /api/auth/otp/request` - Generate OTP
- `POST /api/auth/otp/verify` - Verify OTP

### Menu & Order Endpoints
- `GET /api/menu` - Get menu items
- `GET /api/branches` - Get branches
- `GET /api/orders` - Get orders
- `GET /api/init-data` - Get combined initial data

### Admin Endpoints
- `GET /api/admin/preorders` - View preorders
- `POST /api/admin/preorders/[id]/approve` - Approve preorder
- `POST /api/admin/preorders/[id]/reject` - Reject preorder

---

## 📚 Documentation Files

| File | Content |
|------|---------|
| [DEPLOYMENT_SUMMARY.md](./DEPLOYMENT_SUMMARY.md) | Complete overview ⭐ |
| [OTP_SETUP_COMPLETE.md](./OTP_SETUP_COMPLETE.md) | Setup instructions |
| [OTP_TESTING_GUIDE.md](./OTP_TESTING_GUIDE.md) | Detailed testing |
| [OTP_QUICK_REFERENCE.md](./OTP_QUICK_REFERENCE.md) | Quick lookup |
| [FILES_CREATED.md](./FILES_CREATED.md) | File inventory |

---

## ⚡ Development Mode Features

### In Development Mode:
- ✅ OTP code printed to console
- ✅ In-memory OTP storage (fallback)
- ✅ Detailed error messages
- ✅ Hot module reloading
- ✅ Fast refresh

### View Development Logs:
```bash
# See all OTP generation logs
tail -f /tmp/dev.log | grep "OTP for"

# See all requests
tail -f /tmp/dev.log | grep "POST /api"

# See errors
tail -f /tmp/dev.log | grep -i "error"
```

---

## 🔐 Configuration

### Current Configuration (in .env.local)
```env
WHATSAPP_API_KEY=_1YfQSdXDIba566OjE0KL18pesny-...
WHATSAPP_PHONE_NUMBER_ID=919542468575
WHATSAPP_API_URL=https://waba-v2.360dialog.io
WHATSAPP_OTP_TEMPLATE_APPROVED=false
NODE_ENV=development
```

### Database (Local Supabase)
```env
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
```

---

## ⏳ Next Steps

1. **Test the OTP endpoints** (you can do this now)
   ```bash
   ./test-otp.sh
   ```

2. **Await 360dialog approval** (1-7 days)
   - Contact 360dialog support

3. **When approved:**
   - Set `WHATSAPP_OTP_TEMPLATE_APPROVED=true`
   - Run database migration
   - Deploy to production

4. **UI Integration** (after approval)
   - Add OTP screen to login
   - Integrate with Supabase Auth

---

## 🆘 Troubleshooting

### Server Won't Start
```bash
# Check if port 3000 is in use
lsof -i :3000

# Kill existing process (replace PID)
kill -9 <PID>

# Try starting again
npm run dev
```

### OTP Not Generating
```bash
# Check environment variables
grep WHATSAPP .env.local

# Check server logs
tail -50 /tmp/dev.log
```

### Rate Limiting Issues
```bash
# Rate limit is per phone number
# Try with a different number to test
curl -X POST http://localhost:3000/api/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543299"}'
```

---

## 📞 Support

For issues:
1. Check [OTP_QUICK_REFERENCE.md](./OTP_QUICK_REFERENCE.md)
2. Review [WHATSAPP_TROUBLESHOOTING.md](./WHATSAPP_TROUBLESHOOTING.md)
3. Check server logs: `tail -f /tmp/dev.log`

---

## ✨ What's Ready

✅ **OTP Generation** - Working
✅ **OTP Verification** - Working
✅ **Rate Limiting** - Working (3/hour, 60-sec cooldown)
✅ **WhatsApp Integration** - Ready (waiting for template approval)
✅ **Database Schema** - Ready (migration file available)
✅ **API Endpoints** - All working
✅ **Development Mode** - Full logging

---

**Last Updated:** December 26, 2026
**Status:** ✅ Running on http://localhost:3000
**Ready for:** Testing & Development
