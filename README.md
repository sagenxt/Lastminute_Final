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

Keep `NEXT_PUBLIC_ALLOW_QA_SIGNUPS` unset for this QA setup. Vercel Preview blocks the app's phone OTP flow, including signup.

## Quick Demo Login (isolated QA only)

This feature is disabled unless the server is running in a Vercel Preview deployment with `QA_DEMO_ENABLED=true`, the exact HTTPS `QA_DEMO_ORIGIN`, and `QA_DEMO_SUPABASE_URL` matching `NEXT_PUBLIC_SUPABASE_URL`. It is unavailable in Vercel production, including when the flag is set. Use a separate Supabase project containing only disposable QA data; these settings do not independently prove a project is isolated. Never configure this feature or its secrets in production.

In Preview-only server environment settings, configure `QA_DEMO_TESTER_IDS` as a JSON array of authorized testers' Supabase Auth user IDs. Testers first sign in normally with their own account, open the account menu and unlock **Switch QA persona**. Their verified tester authorization is held in an HTTP-only cookie for up to 15 minutes; after expiry, sign in with the tester account again. Signing out clears that authorization and the current persona session. Removing a tester ID disables future selections immediately. All chosen personas use their own Supabase sessions and database permissions.

Set `QA_DEMO_ACCOUNTS` to a server-only JSON object keyed by `admin`, `owner`, `alkapuri`, `kothapet`, `mansoorabad`, `uppal`, `customer1`, and `customer2`. A team entry has `method: "password"`, `email`, `password`, and the account's Supabase Auth `userId`. Each branch staff entry also requires its `branchId`. Each customer entry has `method: "password"`, `phone` (E.164), `password`, and `userId`. Configure `customer1` for `+919000000001` and `customer2` for `+919000000002`, using their existing IDs. Keep this object out of source control and never use a `NEXT_PUBLIC_` prefix. Unconfigured cards report that they are unavailable.

The existing QA branch accounts are `staff1@lastminute.local` (Uppal), `staff2@lastminute.local` (Mansoorabad), `staff3@lastminute.local` (Kothapet), and `staff4@lastminute.local` (Alkapuri). Configure each matching account's credentials, user ID and branch ID in Preview. Each account must have only active staff memberships for its corresponding branch; the server verifies the configured email, role, memberships and branch slug before installing its session. Do not assign owner or admin accounts to branch cards. The owner, admin and customer cards should use the existing QA accounts.

For example, fill these placeholders privately using the generated password file and the existing branch IDs from the QA database. Choose the existing admin and owner accounts intended for the cards; the rotation file contains both variants of each, but only one of each is used by these cards:

```json
{
  "admin": { "method": "password", "email": "<admin email>", "password": "<admin password>", "userId": "<admin user ID>" },
  "owner": { "method": "password", "email": "<owner email>", "password": "<owner password>", "userId": "<owner user ID>" },
  "uppal": { "method": "password", "email": "staff1@lastminute.local", "password": "<staff 1 password>", "userId": "<staff 1 user ID>", "branchId": "<Uppal branch ID>" },
  "mansoorabad": { "method": "password", "email": "staff2@lastminute.local", "password": "<staff 2 password>", "userId": "<staff 2 user ID>", "branchId": "<Mansoorabad branch ID>" },
  "kothapet": { "method": "password", "email": "staff3@lastminute.local", "password": "<staff 3 password>", "userId": "<staff 3 user ID>", "branchId": "<Kothapet branch ID>" },
  "alkapuri": { "method": "password", "email": "staff4@lastminute.local", "password": "<staff 4 password>", "userId": "<staff 4 user ID>", "branchId": "<Alkapuri branch ID>" },
  "customer1": { "method": "password", "phone": "+919000000001", "password": "<customer 1 password>", "userId": "<customer 1 user ID>" },
  "customer2": { "method": "password", "phone": "+919000000002", "password": "<customer 2 password>", "userId": "<customer 2 user ID>" }
}
```

Both customer cards use the existing accounts' phone numbers and passwords; they do not request SMS. Vercel Preview builds also block the normal phone-OTP sign-in button. Production's normal customer OTP flow is unchanged. This app-level block is not sufficient by itself: clients can call Supabase Auth directly.

**Before QA testing**, confirm the hosted project is isolated from production, disconnect or replace all real SMS provider credentials and delivery hooks in that QA project with a verified non-delivering configuration, and ensure no other service connected to QA can send messages. In Vercel Preview set `WHATSAPP_DELIVERY_MODE=disabled`, do not configure live Meta credentials, and check that no external sender or already-running job can send from QA. Verify these safeguards before enabling tester access; the repository cannot enforce settings in Supabase or external services.

### Preparing QA credential rotation

The separate `scripts/rotate-qa-credentials.mjs` is **not run automatically**. It changes only the passwords of the ten existing QA users; it does not change their IDs, roles, data, session settings or test OTP mappings. It does not require OTP values or OTP-management permissions. The read-only management token is used solely to back up the existing Auth configuration before changing passwords.

1. Confirm project `grwckivczpaigoinfgon` is isolated QA, and complete the non-delivering SMS and WhatsApp safeguards above.
2. In your Supabase account's **Access Tokens** settings, create a token scoped to this QA project with **Auth config: Read only** access (`auth_config_read`). In that QA project's **Settings → API Keys**, obtain its secret/service-role key, not the public anon key. These are different credentials. Do not paste either into chat or put them in a command, source control or shell history. Revoke the temporary management token after use.
3. Open Terminal on your Mac in the LastMinute project folder. When ready, run:

   ```bash
   node scripts/rotate-qa-credentials.mjs
   ```

4. The tool shows the prefilled project and URL and privately prompts for the two administrative credentials. Input is not displayed. Review the project and safeguards; type the exact confirmation shown only if you intend to change live QA passwords. Press Enter instead to cancel.
5. Before updating passwords, the tool saves the Management API Auth configuration response and the replacement passwords in separate owner-only files under `~/.lastminute-qa/`, outside the repository. Treat both files as secrets. The configuration backup may omit or mask provider secrets and does **not** contain old user passwords or database data; keep separate secure backups as required.
6. If a request fails or times out, some updates may have succeeded. Keep the protected files, verify every account before retrying, and securely distribute credentials only through an approved secret manager. Existing sessions may need separate revocation.
7. Configure the Preview-only `QA_DEMO_ACCOUNTS` with the new passwords and existing IDs. Verify both customer cards sign in as their original users and that their order history remains intact.
8. Only after both password logins work, and after confirming real SMS delivery is blocked, open the QA project's **Authentication → Sign In / Providers → Phone** settings. Remove only the two exposed QA test-phone mappings, preserve unrelated mappings and settings, save, and verify the two are absent. Do not make this change in production. Keep the protected backup until the change is verified.

No hosted changes occur until the tool is run and confirmed. No migrations are involved.

### Vercel Preview configuration

Before any deployment, confirm that the selected Supabase project is isolated QA, and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to that project's URL and publishable/anon key. Configure `QA_DEMO_ENABLED`, `QA_DEMO_ORIGIN`, `QA_DEMO_SUPABASE_URL`, `QA_DEMO_TESTER_IDS`, and `QA_DEMO_ACCOUNTS` as described above, restricted to Preview. The origin must exactly match the HTTPS URL used by testers. Supply the newly rotated passwords only through the Preview server environment, and verify all IDs and branch IDs there. Keep `NEXT_PUBLIC_ALLOW_QA_SIGNUPS` unset. Ensure Vercel exposes `NEXT_PUBLIC_VERCEL_ENV=preview` to the Preview build.

Set `WHATSAPP_DELIVERY_MODE=disabled` to prevent sending; the service-role key and Meta credentials are not required for disabled WhatsApp. Configure Supabase Auth's site URL and redirect allowlist for the approved QA origin if using password recovery. A Vercel project, GitLab access and a Preview deployment still need to be set up and verified; do not assume project isolation merely from its name.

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
- `node --test scripts/test-qa-demo.mjs scripts/test-qa-rotation.mjs` — QA demo authorization, branch scope and mocked rotation tests
- `node --test scripts/test-deals.mjs` — deal form validation and default end-time tests
- `node --test scripts/test-whatsapp.mjs` — test-only Meta transport, configuration, and delivery-result tests
- `npm run db:reset` — reset the local Supabase database
- `npm run db:seed-demo` — create/update local demo users and import the catalogue

The API currently supports branch menu/pickup-time reads, customer order placement, staff order transitions, manager stock adjustments, and Admin branch-setting updates. Orders reserve stock atomically, snapshot prices, are idempotent by customer/key, and record status history. Payments are recorded as cash or UPI at counter collection; no online payment provider is enabled.

Password recovery emails are captured by the local email viewer (usually `http://127.0.0.1:54324`). In-app order status changes use Supabase Realtime with a 15-second refresh fallback.

The schema and transactional behavior can be exercised without Docker using PGlite. PGlite does not emulate Supabase Auth, PostgREST, SMS delivery, or Realtime. Full local end-to-end testing against those services requires Docker Desktop and `supabase start`.
