# Step-by-Step: Get Your Supabase Keys

## ✅ Step 1: Open Supabase Dashboard

1. Go to: https://app.supabase.com
2. Log in with your account
3. Click on your project: **"qcaslvslkutbqqxllrjl"** (or your project name)

## ✅ Step 2: Navigate to API Settings

1. In the left sidebar, click **Settings** (gear icon)
2. Click **API** tab
3. You'll see three sections:

### Section A: Project URL
```
Your API URL looks like:
https://qcaslvslkutbqqxllrjl.supabase.co
```
✅ Copy this → This is your `NEXT_PUBLIC_SUPABASE_URL`

### Section B: API Keys
You'll see two keys:

**Anon Public Key** (safe to expose)
```
Starts with: sb_publishable_...
```
✅ Copy this → This is your `NEXT_PUBLIC_SUPABASE_ANON_KEY`

**Service Role Secret** (DO NOT expose)
```
Starts with: sb_secret_...
```
✅ Copy this → This is your `SUPABASE_SERVICE_ROLE_KEY`

## ✅ Step 3: Add to Vercel

1. Go to: https://vercel.com/dashboard
2. Click your project: **Lastminute_Final**
3. Click **Settings** tab
4. Click **Environment Variables** in the left sidebar

### Add Variable 1:
- **Name:** `NEXT_PUBLIC_SUPABASE_URL`
- **Value:** `https://qcaslvslkutbqqxllrjl.supabase.co`
- **Environments:** Select all (Production, Preview, Development)
- Click **Add**

### Add Variable 2:
- **Name:** `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **Value:** Paste the Anon Public Key from Supabase
- **Environments:** Select all
- Click **Add**

### Add Variable 3:
- **Name:** `SUPABASE_SERVICE_ROLE_KEY`
- **Value:** Paste the Service Role Secret from Supabase
- **Environments:** Select all
- Click **Add**

## ✅ Step 4: Add WhatsApp API Key (Already Have)

### Add Variable 4:
- **Name:** `WHATSAPP_API_KEY`
- **Value:** `_1YfQSdXDIba566OjE0KL18pesny-OZ-njlpFje2lzhRVW-cr3-aB2Np3ZrOhr-RcrOMtTYuua4By7tewUWcUQ`
- **Environments:** Select all
- Click **Add**

## ✅ Step 5: Add WhatsApp Phone Number ID

You need to get this from 360dialog:

1. Go to: https://www.360dialog.com
2. Navigate to: Maama Bakers channel settings
3. Find: **Phone Number ID** or **WABA ID**
4. It looks like: `1234567890123456`

### Add Variable 5:
- **Name:** `WHATSAPP_PHONE_NUMBER_ID`
- **Value:** Paste the Phone Number ID from 360dialog
- **Environments:** Select all
- Click **Add**

## ✅ Step 6: Redeploy

After adding all variables:

```bash
cd /Users/vinodbandaru/Documents/Lastminute\ 2
vercel --prod
```

Or redeploy from Vercel dashboard:
1. Go to Deployments tab
2. Find the latest deployment
3. Click the three dots → Redeploy

## ✅ Done!

Once redeployed, your production OTP signup should work! 🎉

### Troubleshooting:
- If still getting "Failed to generate OTP", check Vercel Logs:
  - Go to: Vercel Dashboard → Lastminute_Final → Deployments
  - Click latest deployment → Logs
  - Look for errors related to Supabase connection
