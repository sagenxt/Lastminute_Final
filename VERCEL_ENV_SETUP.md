# Vercel Environment Variables Setup

## Required Environment Variables for Production (Vercel)

### Supabase Configuration
```
NEXT_PUBLIC_SUPABASE_URL=https://your-supabase-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### WhatsApp 360dialog Configuration
```
WHATSAPP_API_KEY=your-360dialog-api-key
WHATSAPP_PHONE_NUMBER_ID=your-phone-number-id
```

## Steps to Add Environment Variables to Vercel

1. **Go to Vercel Project Settings**
   - Navigate to: https://vercel.com/dashboard/project/[your-project]/settings/environment-variables

2. **Add each variable:**
   - Name: `NEXT_PUBLIC_SUPABASE_URL`
   - Value: (get from Supabase dashboard)
   - Environments: Production, Preview, Development

3. **Repeat for all required variables**

4. **Redeploy** after adding variables

## Getting Your Supabase Credentials

1. Go to https://app.supabase.com
2. Select your project
3. Go to Settings → API
4. Copy the URLs and Keys

## Getting Your 360dialog Credentials

1. Go to https://www.360dialog.com
2. Find your API Key in account settings
3. Get your WhatsApp Phone Number ID from the channel settings
