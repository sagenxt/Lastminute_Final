# LastMinute

LastMinute is a Next.js app backed by Supabase Auth and PostgreSQL. Supabase provides OTP/password authentication, row-level security, transactional order and stock RPCs, and Realtime order updates.

## Local setup

Requirements: Node.js 20.9+, npm, Docker Desktop, and the Supabase CLI (`npx supabase`).

```bash
npm install
npx supabase start
npx supabase status
```

Copy `.env.example` to `.env.local` and fill in the local `API_URL`, `ANON_KEY`, and `SERVICE_ROLE_KEY` from `supabase status`. Use:

- `NEXT_PUBLIC_SUPABASE_URL` = local API URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = local anon key
- `SUPABASE_SERVICE_ROLE_KEY` = local service-role key

Never use a production service-role key for local seeding.

```bash
npm run db:reset
npm run db:seed-demo
npm run dev
```

`db:reset` applies the schema and creates a Maama Bakers demo business with four branches. Their addresses, phone numbers, hours and inventory are placeholders for local testing and must be replaced/verified by an Admin before launch. The seed contains the supplied 110 products, 155 source variants, and 112 images. Cake weights are seeded from 0.5 kg through 10 kg in 0.5 kg steps. Existing 0.5 kg and 1 kg source prices are preserved; weights above 1 kg are provisional linear estimates based on the 1 kg price and must be reviewed by the business.

## Local demo accounts

All eight accounts are created by the local seed. Demo credentials are documented here only and are intentionally not shown in the application. Staff, Owner and Admin accounts use the demo password below. Customer accounts use Supabase's configured local test OTPs.

| Persona | Login | Local credential |
|---|---|---|
| Customer 1 | `+919000000001` | OTP `111111` |
| Customer 2 | `+919000000002` | OTP `222222` |
| Staff 1 | `staff1@lastminute.local` | `LastMinuteDemo!2026` |
| Staff 2 | `staff2@lastminute.local` | `LastMinuteDemo!2026` |
| Owner 1 | `owner1@lastminute.local` | `LastMinuteDemo!2026` |
| Owner 2 | `owner2@lastminute.local` | `LastMinuteDemo!2026` |
| Admin 1 | `admin1@lastminute.local` | `LastMinuteDemo!2026` |
| Admin 2 | `admin2@lastminute.local` | `LastMinuteDemo!2026` |

These are disposable development credentials. `scripts/seed-demo.mjs` refuses non-local Supabase URLs and production mode.

For isolated QA deployments, `NEXT_PUBLIC_ALLOW_QA_SIGNUPS=true` lets customers create accounts with configured Supabase test phone numbers. It defaults to false and must remain unset outside QA. Supabase test phone mappings skip SMS delivery only for the listed numbers.

## Install on mobile or desktop

LastMinute is an installable Progressive Web App. Serve the production app over HTTPS (localhost is allowed for development), open it in a supported browser, and choose **Install app** in the top bar. Browsers with a native install prompt open it directly. On iPhone/iPad, use Safari's **Share → Add to Home Screen** flow. The install action is hidden once the browser reports that the app is installed.

The service worker caches only the public app entry page and versioned static assets (including catalogue images). It never caches Supabase API responses, accounts, or order data. Core ordering and staff operations still require a network connection.

The interface adapts for small screens with a compact header, location control, stacked order cards, and a safe-area-aware checkout bar.

## Commands and current scope

- `npm run dev` — local web app
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript
- `npm run build` — production build
- `npm run test:db` — migration, seed SQL, order idempotency, stock lifecycle, and status history tests using PGlite
- `npm run db:reset` — reset the local Supabase database
- `npm run db:seed-demo` — create/update local demo users and import the catalogue

The API currently supports branch menu/pickup-time reads, customer order placement, staff order transitions, manager stock adjustments, and Admin branch-setting updates. Orders reserve stock atomically, snapshot prices, are idempotent by customer/key, and record status history. Payments are recorded as cash or UPI at counter collection; no online payment provider is enabled.

Password recovery emails are captured by the local email viewer (usually `http://127.0.0.1:54324`). In-app order status changes use Supabase Realtime with a 15-second refresh fallback.

The schema and transactional behavior can be exercised without Docker using PGlite. PGlite does not emulate Supabase Auth, PostgREST, SMS delivery, or Realtime. Full local end-to-end testing against those services requires Docker Desktop and `supabase start`.
