# ⚠️ Vercel Environment Variables - MUST CONFIGURE

Your app is failing on Vercel because environment variables are missing!

## Production Supabase URL (Found)
```
NEXT_PUBLIC_SUPABASE_URL=https://qcaslvslkutbqqxllrjl.supabase.co
```

## Missing on Vercel - ADD THESE NOW:

### 1️⃣ Public Variables (can be in code)
- [ ] `NEXT_PUBLIC_SUPABASE_URL` = https://qcaslvslkutbqqxllrjl.supabase.co
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY` = (find in Supabase dashboard)

### 2️⃣ Secret Variables (DO NOT commit to repo)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` = (find in Supabase dashboard)
- [ ] `WHATSAPP_API_KEY` = _1YfQSdXDIba566OjE0KL18pesny-OZ-njlpFje2lzhRVW-cr3-aB2Np3ZrOhr-RcrOMtTYuua4By7tewUWcUQ
- [ ] `WHATSAPP_PHONE_NUMBER_ID` = (find in 360dialog)

## How to Fix:

1. Go to: https://vercel.com/dashboard
2. Click on your project
3. Go to: Settings → Environment Variables
4. Add each variable above
5. Set environment to: Production (or Production + Preview + Development)
6. Redeploy: `vercel --prod`

## Find Your Supabase Keys:

1. Go to: https://app.supabase.com
2. Select your project
3. Click Settings → API
4. Copy:
   - API URL → `NEXT_PUBLIC_SUPABASE_URL`
   - Anon Public Key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Service Role Secret → `SUPABASE_SERVICE_ROLE_KEY`

## Find Your WhatsApp Phone Number ID:

1. Go to: https://www.360dialog.com
2. Navigate to your Maama Bakers channel
3. Find the Phone Number ID in channel settings
4. Add as `WHATSAPP_PHONE_NUMBER_ID`

⚠️ WITHOUT THESE, THE APP WILL FAIL ON PRODUCTION!
