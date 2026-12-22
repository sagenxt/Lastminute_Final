# Deployment to Vercel - Complete Guide

## Prerequisites

1. **GitHub/GitLab Account** ✅ You already have both!
2. **Vercel Account** - Sign up at https://vercel.com
3. **Supabase Project** - For production database
4. **Domain** (optional) - For custom domain

## Step 1: Push Code to GitHub

Your code is already in git. Just push the latest changes:

```bash
# Stage all changes
git add .

# Commit changes
git commit -m "Add WhatsApp integration, Vercel deployment ready"

# Push to GitHub (origin)
git push origin main

# Also push to GitLab (gitlab)
git push gitlab main
```

## Step 2: Set Up Production Supabase

### 2.1 Create Production Supabase Project

1. Go to https://app.supabase.com
2. Click "New Project"
3. Choose region (preferably close to your users)
4. Create project
5. Wait for project to initialize

### 2.2 Get Production Credentials

In Supabase dashboard:
1. Go to **Settings → API**
2. Copy `Project URL` → This is `NEXT_PUBLIC_SUPABASE_URL`
3. Copy `anon public key` → This is `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Copy `service_role key` → This is `SUPABASE_SERVICE_ROLE_KEY`

**Keep these secure!** Don't share the service_role_key publicly.

### 2.3 Apply Database Schema

**Option A: Using Supabase UI (easiest)**
1. Go to Supabase Dashboard → SQL Editor
2. Click "New Query"
3. Copy content from each migration file and run them in order:
   - `supabase/migrations/20261219000100_core.sql`
   - `supabase/migrations/20261220000100_hot_deals.sql`
   - `supabase/migrations/20261220000200_food_classification.sql`
   - `supabase/migrations/20261220000300_catalogue_management.sql`
   - `supabase/migrations/20261220000400_all_branch_deals.sql`
   - `supabase/migrations/20261220000500_whatsapp_deals.sql`
   - `supabase/migrations/20261220000600_team_menu_item_images.sql`

**Option B: Using Supabase CLI**
```bash
# Set environment variables
export SUPABASE_ACCESS_TOKEN=your_access_token_from_supabase
export SUPABASE_DB_PASSWORD=your_db_password

# Push migrations to production
npx supabase db push --linked
```

### 2.4 Seed Production Data

After migrations, seed data:

```bash
# Update .env.local temporarily with production Supabase credentials
# Then run:
npm run db:seed-demo
```

## Step 3: Deploy to Vercel

### 3.1 Connect GitHub to Vercel

1. Go to https://vercel.com/new
2. Click "Import Git Repository"
3. Connect your GitHub account (if not connected)
4. Select `sagenxt/Lastminute` repository
5. Click "Import"

### 3.2 Configure Environment Variables

In Vercel Project Settings → Environment Variables:

**Add these variables:**

| Key | Value | Environment |
|-----|-------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://your-project.supabase.co` | Production, Preview, Development |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your anon key | Production, Preview, Development |
| `SUPABASE_SERVICE_ROLE_KEY` | Your service role key | Production, Preview only (not Development) |
| `NEXT_PUBLIC_ALLOW_QA_SIGNUPS` | `false` | Production |
| `LOCAL_DEMO_PASSWORD` | `111111` | All |
| `NEXT_PUBLIC_VERCEL_ENV` | `production` | Production only |

**How to add:**
1. Click "Environment Variables"
2. Enter Key and Value
3. Select which environments need this variable
4. Click "Save"

### 3.3 Deploy

After env vars are configured:

```bash
# Just push code - Vercel auto-deploys
git push origin main
```

**Or manually in Vercel:**
1. Click "Deploy" in Vercel dashboard
2. Watch build progress
3. Click deployment URL when ready

## Step 4: Set Up Production Database

After Vercel deployment, seed the production database:

```bash
# Update .env.local with production Supabase credentials
NEXT_PUBLIC_SUPABASE_URL=https://your-prod-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_prod_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_prod_service_role_key
LOCAL_DEMO_PASSWORD=111111

# Run seeding script
npm run db:seed-demo
```

This will create:
- ✅ 13 demo accounts (ready to test)
- ✅ 110 products with images
- ✅ 14 categories
- ✅ Automatic dietary labels (veg/non-veg)
- ✅ Branches and pickup slots

## Step 5: Post-Deployment Testing

### 5.1 Test Your Deployment

1. Click the Vercel deployment URL
2. Try logging in:
   - **Email:** `customer1@yopmail.com`
   - **Password:** `111111`
   - Or **Phone:** `9000000001` → **OTP:** `111111`
3. Browse products
4. Add items to cart
5. Place an order

### 5.2 Check Logs

In Vercel:
- Go to your project
- Click "Deployments"
- Select latest deployment
- Click "Logs" to see any errors

## Step 6: Custom Domain (Optional)

### 6.1 Add Domain in Vercel

1. Go to Vercel Project → Settings → Domains
2. Add your domain (e.g., `lastminute.com`)
3. Follow DNS configuration
4. Wait for DNS propagation (24-48 hours)

### 6.2 Update Supabase

In Supabase Dashboard:
1. Go to **Authentication → URL Configuration**
2. Add your production domain to "Redirect URLs"
3. Example: `https://lastminute.com/auth/callback`

## Step 7: WhatsApp OTP Integration

### 7.1 Add WhatsApp Credentials to Vercel

Add these environment variables in Vercel:

```
WHATSAPP_API_KEY = your_whatsapp_api_key
WHATSAPP_PHONE_NUMBER_ID = your_phone_number_id
WHATSAPP_BUSINESS_ACCOUNT_ID = your_account_id
OTP_EXPIRY_SECONDS = 300
```

### 7.2 Update Code

Update `src/app/api/auth/phone-login/route.ts` with actual WhatsApp API integration.

See `WHATSAPP_INTEGRATION.md` for detailed instructions.

### 7.3 Deploy

```bash
git add .
git commit -m "Integrate WhatsApp OTP for production"
git push origin main
# Vercel auto-deploys
```

## Demo Accounts (After Seeding)

| Type | Email/Phone | Password |
|------|-------------|----------|
| **Customer 1** | customer1@yopmail.com or 9000000001 | 111111 |
| **Customer 2** | customer2@yopmail.com or 9000000002 | 111111 |
| **Customer 3** | customer3@yopmail.com or 9000000003 | 111111 |
| **Customer 4** | customer4@yopmail.com or 9000000004 | 111111 |
| **Staff 1-4** | staff1-4@yopmail.com | 111111 |
| **Owner 1-4** | owner1-4@yopmail.com | 111111 |
| **Admin** | admin@yopmail.com | 111111 |

## Monitoring & Maintenance

### Real-Time Monitoring

- **Vercel Logs:** See errors as they happen
- **Vercel Analytics:** Page views, performance, edge locations
- **Supabase Logs:** Database queries, auth events

### Set Up Alerts

Consider adding:
- Error tracking (Sentry)
- Uptime monitoring (StatusPage)
- Performance monitoring (Vercel Analytics)

## Important Security Notes

✅ **Never commit secrets to git**
✅ Use Vercel's environment variables (encrypted at rest)
✅ Service role key only on backend
✅ Enable Supabase RLS (Row-Level Security)
✅ Use HTTPS everywhere
✅ Regularly update dependencies

## Cost Estimation

| Service | Free Tier | Production Tier |
|---------|-----------|-----------------|
| **Vercel** | 100GB bandwidth/month | $20+/month |
| **Supabase** | 500MB database, 2GB bandwidth | $25+/month |
| **WhatsApp API** | Pay-per-message | $0.0079-0.0099 per message |
| **Domain** | - | $10-15/year |

## Troubleshooting

### Blank Page on Deployment
```bash
# Check Vercel logs for build errors
# Verify all environment variables are set
# Check Supabase connectivity
```

### Auth Errors
- Verify NEXT_PUBLIC_SUPABASE_URL is correct
- Verify NEXT_PUBLIC_SUPABASE_ANON_KEY is correct
- Check Supabase auth settings

### Database Not Connected
- Verify Supabase project is running
- Check IP allowlist in Supabase (if needed)
- Verify credentials in Vercel env vars

### Slow Performance
- Optimize database queries
- Use Vercel Analytics to identify slow pages
- Check Supabase query performance

## Rollback

If deployment has issues:

```bash
# In Vercel dashboard:
1. Click "Deployments"
2. Find previous working deployment
3. Click "Redeploy"
# This reuses old code and env vars
```

## Next Steps Checklist

- [ ] Push code to GitHub: `git push origin main`
- [ ] Create production Supabase project
- [ ] Get Supabase credentials (URL, keys)
- [ ] Apply database migrations to production
- [ ] Connect GitHub to Vercel
- [ ] Add environment variables in Vercel
- [ ] Deploy to Vercel
- [ ] Test login and ordering
- [ ] Seed production database
- [ ] Set up custom domain (optional)
- [ ] Integrate WhatsApp OTP
- [ ] Set up monitoring
- [ ] Go live! 🚀

---

**You're ready to deploy! Start with pushing your code to GitHub. 🚀**
