# LastMinute

LastMinute is a Next.js app backed by Supabase Auth and PostgreSQL. Supabase provides OTP/password authentication, row-level security, transactional order and stock RPCs, and Realtime order updates.

## Local setup

Requirements: Node.js 20.9+, npm, Docker Desktop, and the Supabase CLI (`npx supabase`).

```bash
npm install
```

Set unique local-only values for `LOCAL_DEMO_OTP_1` and `LOCAL_DEMO_OTP_2` in an ignored `.env` file at the project root before `npx supabase start`. Each OTP must be six digits. The Supabase CLI reads this file for the local test-phone configuration; never reuse QA credentials.

```bash
npx supabase start
npx supabase status
```

Copy `.env.example` to `.env.local` and fill in the local `API_URL`, `ANON_KEY`, and `SERVICE_ROLE_KEY` from `supabase status`. Set a unique local-only `LOCAL_DEMO_PASSWORD` of at least eight characters. Use:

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

All eight accounts are created by the local seed. Staff, Owner and Admin accounts use `LOCAL_DEMO_PASSWORD`. Customer accounts use the matching local test OTP configured in `.env`.

| Persona | Login | Local credential setting |
|---|---|---|
| Customer 1 | `+919000000001` | `LOCAL_DEMO_OTP_1` |
| Customer 2 | `+919000000002` | `LOCAL_DEMO_OTP_2` |
| Staff 1 | `staff1@lastminute.local` | `LOCAL_DEMO_PASSWORD` |
| Staff 2 | `staff2@lastminute.local` | `LOCAL_DEMO_PASSWORD` |
| Owner 1 | `owner1@lastminute.local` | `LOCAL_DEMO_PASSWORD` |
| Owner 2 | `owner2@lastminute.local` | `LOCAL_DEMO_PASSWORD` |
| Admin 1 | `admin1@lastminute.local` | `LOCAL_DEMO_PASSWORD` |
| Admin 2 | `admin2@lastminute.local` | `LOCAL_DEMO_PASSWORD` |

These are disposable development credentials. `scripts/seed-demo.mjs` refuses non-local Supabase URLs and production mode.

For isolated QA deployments, `NEXT_PUBLIC_ALLOW_QA_SIGNUPS=true` lets customers create accounts with configured Supabase test phone numbers. It defaults to false and must remain unset outside QA. Supabase test phone mappings skip SMS delivery only for the listed numbers.

## Install on mobile or desktop

LastMinute is an installable Progressive Web App. Serve the production app over HTTPS (localhost is allowed for development), open it in a supported browser, and choose **Install app** in the top bar. Browsers with a native install prompt open it directly. On iPhone/iPad, use Safari's **Share → Add to Home Screen** flow. The install action is hidden once the browser reports that the app is installed.

The service worker caches only the public app entry page and versioned static assets (including catalogue images). It never caches Supabase API responses, accounts, or order data. Core ordering and staff operations still require a network connection.

The interface adapts for small screens with a compact header, bottom navigation, stacked order cards, and a safe-area-aware checkout bar above the navigation.
The storefront rotates bakery images automatically, unless reduced motion is enabled. Customers can search menu items by name and filter by category without changing their cart. The Cakes navigation opens the cake category in the menu.

The account menu contains the current persona and the sign-out action. Supabase persists and refreshes the browser session rather than imposing an app-level 24-hour timeout; signing out affects the current session. Provider session limits, revocation, or cleared browser data can still require signing in again.

Customers can filter verified food types and sort by the lowest available effective price for each product. The non-vegetarian filter includes products marked as containing egg; products whose food type has not been verified are not included in these filters. Changing pickup location asks for confirmation when the cart is not empty, then clears the cart and pickup selection.

Business-wide owners and Admins can verify food types in the **Food types** workspace. A product's classification applies to all its variants and branches; leave it unverified when ingredients differ or are unknown. Apply `20261220000200_food_classification.sql` to an existing database before using this workspace. The existing menu remains available before the migration.

Staff, Owners and Admins can open the read-only **Menu** to see branch-specific prices, active deals and sold-out items. Branch choices are limited to their memberships (or all branches for platform Admins); business-wide memberships cover all branches of that business. Closed and paused branches remain available for price reference. The customer storefront remains public and is unchanged.

## Adding items

Business-wide owners and Admins can use **Items** to add an item in an existing category, with one or more sizes and prices. Choose all branches (the default) or selected branches, and enter opening stock for each size and selected branch. The all-branches choice also lists the item at future branches of the same brand, initially with zero stock. Zero-stock sizes appear sold out; update stock or branch selection for items added through this screen under **Manage added items**. Stock cannot be reduced below reserved units; stop active or scheduled deals before removing a branch. Food type defaults to unverified and should only be changed when ingredients are confirmed.

Apply `20261220000300_catalogue_management.sql` to existing databases before using item management. This screen does not yet manage branch selection or stock for pre-existing items.

Business-wide Owners and Admins can optionally upload an image when creating an item, and use **Manage item images** to replace images for any active item, including imported items. Images must be JPEG, PNG or WebP, up to 4 MB and 40 megapixels; they are resized and converted to WebP without embedded metadata. Images are public, so do not upload private content. If an image upload fails after item creation, the item remains created and the image can be retried under **Manage item images**.

Apply `20261220000600_team_menu_item_images.sql` after all earlier migrations before deploying the team menu and item images. It configures the public `catalogue-images` Supabase Storage bucket and restricts uploads and cleanup to authorized Owners and Admins. The app serves images through its own image route; keep the Supabase URL configured on the server.

## Hot Deals

Owners and Admins can publish a deal for one item at a selected branch, using a fixed deal price or percentage discount and either a limited allocation or unlimited deal quantity. The end time is optional; if left blank, the deal ends at 11:59 PM on the current day in the device's local time. Unlimited deals remain subject to available stock. Owners and Admins can also stop a published deal.

Business-wide Owners and Admins can select **All branches**. The quantity is separate for each branch; percentage discounts use each branch's regular price. Branches with an unavailable item, an existing active deal, or an invalid deal price are skipped, with reasons shown under all-branch deal results. New branches of the item's brand are checked once when they first open while the deal is active; a skipped branch is not retried automatically. Stock remains subject to each branch's availability. Stop a deal by selecting its individual branch.

The Hot Deals button and navigation appear only when the selected branch has available deal items. Prices and deal quantities refresh periodically; customers must review cart changes before checkout, and the database checks the expected price when an order is submitted.

Apply the `20261220000100_hot_deals.sql` migration before enabling this feature on an existing database. Without it, the regular menu remains available but deal management is unavailable and checkout does not have the new expected-price check.
Apply `20261220000400_all_branch_deals.sql` after the catalogue migration to enable all-branch deals.

## WhatsApp deal notifications

Apply `20261220000500_whatsapp_deals.sql` after the all-branch deals migration and before deploying this version; the deal form also uses it to prevent duplicate publications on retries. A Super Admin must enable WhatsApp platform-wide, and a business-wide Owner or Admin must configure the bakery's Meta phone number ID, approved template name and language, and estimated per-message rate under **WhatsApp**. The rate is an estimate, not a quotation; actual Meta charges depend on Meta's pricing and delivery.

Use an approved marketing template whose body has exactly these three ordered text parameters:

```text
{{1}} has a Hot Deal! {{2}} Order here: {{3}}
```

The parameters are the bakery name, the editable deal message, and the branch-specific Hot Deals URL. The template must be approved in Meta before live sending. Store `WHATSAPP_META_ACCOUNTS`, `WHATSAPP_META_API_VERSION` (for example `v25.0`), `WHATSAPP_APP_URL` (the public HTTPS origin), and `SUPABASE_SERVICE_ROLE_KEY` only in the server's environment, never in the browser or source control. `WHATSAPP_META_ACCOUNTS` is a JSON object keyed by bakery brand ID, with each value containing `phoneNumberId` and `accessToken`. The Super Admin must authorize each bakery's phone number and token there; business settings cannot select another bakery's sender. Each token must have permission to send from its phone number.

`WHATSAPP_DELIVERY_MODE` defaults to `disabled`. Use `test` to exercise the workflow without contacting Meta; test results are explicitly marked as simulated. Live delivery requires `WHATSAPP_DELIVERY_MODE=live`, a Vercel production deployment, and the server settings above. Vercel Workflow handles the durable sending steps; the local Workflow backend is for development only.

Customers can opt in or out for their selected branch in the account menu. A verified mobile number is required to opt in. Only customers with current WhatsApp consent for a branch where the deal is available are included; numbers are deduplicated and consent and availability are checked again before each message. The initial recipient count is an estimate, and the final count and cost require explicit confirmation after publication. Stopping or expiring a branch's deal prevents remaining messages for that branch. A Meta acceptance is not a delivery receipt; ambiguous failures are marked unknown and are not automatically resent.

## Commands and current scope

- `npm run dev` — local web app
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript
- `npm run build` — production build
- `npm run test:db` — migration, seed SQL, order idempotency, stock lifecycle, and status history tests using PGlite
- `npm run test:menu` — food classification, filtering, and price-sorting tests
- `node --test scripts/test-item-images.mjs scripts/test-item-image-api.mjs` — item image validation, conversion and upload failure tests
- `node --test scripts/test-seed-config.mjs` — local demo credential configuration test
- `node --test scripts/test-deals.mjs` — deal form validation and default end-time tests
- `node --test scripts/test-whatsapp.mjs` — test-only Meta transport, configuration, and delivery-result tests
- `npm run db:reset` — reset the local Supabase database
- `npm run db:seed-demo` — create/update local demo users and import the catalogue

The API currently supports branch menu/pickup-time reads, customer order placement, staff order transitions, manager stock adjustments, and Admin branch-setting updates. Orders reserve stock atomically, snapshot prices, are idempotent by customer/key, and record status history. Payments are recorded as cash or UPI at counter collection; no online payment provider is enabled.

Password recovery emails are captured by the local email viewer (usually `http://127.0.0.1:54324`). In-app order status changes use Supabase Realtime with a 15-second refresh fallback.

The schema and transactional behavior can be exercised without Docker using PGlite. PGlite does not emulate Supabase Auth, PostgREST, SMS delivery, or Realtime. Full local end-to-end testing against those services requires Docker Desktop and `supabase start`.
