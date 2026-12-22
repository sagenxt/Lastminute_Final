# 🚀 Quick Start Guide

**For anyone extracting the zip file for the first time:**

## Prerequisites
- **Node.js** 20.9+ (download from https://nodejs.org)
- **Docker Desktop** (download from https://www.docker.com/products/docker-desktop)
- **Supabase CLI** (installed automatically with npm)

---

## Setup Steps (Copy & Paste in Order)

### Step 1: Install Dependencies
```bash
npm install
```
*(Takes 1-2 minutes)*

---

### Step 2: Create `.env.local` File
```bash
cp .env.example .env.local
```

Then edit `.env.local` and fill in:
```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH
SUPABASE_SERVICE_ROLE_KEY=sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz
LOCAL_DEMO_PASSWORD=111111
LOCAL_DEMO_OTP_1=123456
LOCAL_DEMO_OTP_2=234567
QA_DEMO_ENABLED=false
WHATSAPP_DELIVERY_MODE=disabled
WHATSAPP_APP_URL=http://localhost:3000
```

---

### Step 3: Start Supabase (Backend Database)
```bash
npx supabase start
```
*(Takes 2-3 minutes on first run)*

**Wait for the message:** `Started supabase local development setup.`

---

### Step 4: Setup Database Schema & Demo Data
```bash
npm run db:reset
```

```bash
npm run db:seed-demo
```

---

### Step 5: Start the App
**In a NEW terminal window**, run:
```bash
npm run dev
```

---

### Step 6: Open in Browser
Go to: **http://localhost:3000**

---

## 🔐 Sign In with Demo Accounts

**All Passwords: `111111`**

**Staff (Branch Managers):**
- `staff1@yopmail.com` - Branch 1
- `staff2@yopmail.com` - Branch 2
- `staff3@yopmail.com` - Branch 3
- `staff4@yopmail.com` - Branch 4

**Owner (Business Owner):**
- `owner1@yopmail.com`
- `owner2@yopmail.com`
- `owner3@yopmail.com`
- `owner4@yopmail.com`

**Admin (Platform Admin):**
- `admin@yopmail.com`

**Customers (Phone Login):**
- `+919000000001` → Branch 1
- `+919000000002` → Branch 2
- `+919000000003` → Branch 3
- `+919000000004` → Branch 4

---

## ⚠️ Troubleshooting

**"Can't reach the sign-in service"**
- Make sure Docker Desktop is running
- Make sure `npx supabase start` completed successfully
- Kill old processes: `npx supabase stop` then restart

**"Port already in use"**
- Another app is using the port
- Kill it with: `lsof -i :3000` then `kill <PID>`

**"npm command not found"**
- Install Node.js from https://nodejs.org

---

## 📂 Project Structure

- `src/app/` - Frontend (Next.js React components)
- `src/lib/` - Shared utilities
- `supabase/` - Database migrations & seed data
- `public/` - Static files & product images
- `scripts/` - Helper scripts

---

## 🛑 Stopping Everything

```bash
# Stop the dev server
Ctrl+C (in the dev server terminal)

# Stop Supabase
npx supabase stop
```

---

**That's it! You're ready to develop! 🎉**
