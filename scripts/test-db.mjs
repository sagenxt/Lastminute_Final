import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const migrationPath = new URL("../supabase/migrations/20261219000100_core.sql", import.meta.url);
const migration = (await readFile(migrationPath, "utf8")).replace(
  "create extension if not exists pgcrypto with schema extensions;",
  "",
);
const publicationBlock = /do \$\$\s*begin\s*alter publication supabase_realtime add table public\.orders;\s*alter publication supabase_realtime add table public\.order_events;\s*exception when duplicate_object or undefined_object then null;\s*end;\s*\$\$;/;

if (!publicationBlock.test(migration)) throw new Error("Realtime publication block changed; update the PGlite test setup.");

await db.exec(`
  create role anon;
  create role authenticated;
  create role service_role;
  create schema auth;
  create schema extensions;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    raw_user_meta_data jsonb not null default '{}'::jsonb,
    phone text
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
`);
await db.exec(migration.replace(publicationBlock, ""));
await db.exec(await readFile(new URL("../supabase/seed.sql", import.meta.url), "utf8"));

const customerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ownerId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const adminId = "cccccccc-cccc-4ccc-8ccc-cccccccccccd";
const branchId = "33333333-3333-4333-8333-333333333331";
const businessId = "11111111-1111-4111-8111-111111111111";
const brandId = "22222222-2222-4222-8222-222222222222";

await db.query("insert into auth.users (id, phone) values ($1, '+919000000001'), ($2, '+919000000003')", [
  customerId,
  ownerId,
]);
await db.query("insert into auth.users (id) values ($1)", [adminId]);
await db.query("insert into public.platform_admins (user_id) values ($1)", [adminId]);
await db.query(
  "insert into public.business_memberships (user_id, business_id, role) values ($1, $2, 'owner')",
  [ownerId, businessId],
);
const { rows: categoryRows } = await db.query(
  "insert into public.categories (brand_id, name) values ($1, 'Test') returning id",
  [brandId],
);
const { rows: productRows } = await db.query(
  "insert into public.products (brand_id, category_id, external_key, name) values ($1, $2, 'test', 'Test cake') returning id",
  [brandId, categoryRows[0].id],
);
const { rows: variantRows } = await db.query(
  "insert into public.product_variants (product_id, external_key, name, standard_price_paise) values ($1, 'regular', 'Regular', 50000) returning id",
  [productRows[0].id],
);
await db.query(
  "insert into public.branch_variants (branch_id, variant_id, on_hand) values ($1, $2, 4)",
  [branchId, variantRows[0].id],
);

await db.exec("set role anon");
const { rows: publicAvailability } = await db.query(
  "select branch_id, variant_id, is_available from public.branch_menu_availability where branch_id = $1",
  [branchId],
);
assert.equal(publicAvailability.length, 1);
assert.equal(publicAvailability[0].is_available, true);
await assert.rejects(db.query("select on_hand from public.branch_variants"), /permission denied/);
await db.exec("reset role");

await db.exec("set role authenticated");
await setUser(customerId);
const { rowCount: customerUpdates } = await db.query(
  "update public.branches set address = 'Unauthorized change' where id = $1",
  [branchId],
);
assert.equal(customerUpdates, 0, "customers cannot change branch settings");
await setUser(adminId);
await db.query(
  "update public.branches set address = 'Admin-confirmed demo address' where id = $1",
  [branchId],
);
assert.equal(
  (await db.query("select address from public.branches where id = $1", [branchId])).rows[0].address,
  "Admin-confirmed demo address",
  "platform Admin can manage branch details",
);
await db.exec("reset role");

const { rows: shortLeadSlot } = await db.query(
  `insert into public.pickup_slots (branch_id, starts_at, ends_at, cutoff_at, capacity)
   values ($1, now() + interval '90 minutes', now() + interval '120 minutes', now() + interval '60 minutes', 2)
   returning id`,
  [branchId],
);
await setUser(customerId);
await assert.rejects(
  db.query(
    "select public.submit_order($1, 'Test Customer', $2::jsonb, $3, $4)",
    [
      branchId,
      JSON.stringify([{ variant_id: variantRows[0].id, quantity: 1, customizations: { custom_cake: true } }]),
      "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      shortLeadSlot[0].id,
    ],
  ),
  /Custom cakes require a pickup time at least two hours from now/,
);
assert.equal(
  (await db.query("select reserved from public.branch_variants where branch_id = $1", [branchId])).rows[0].reserved,
  0,
  "invalid custom-cake lead time does not reserve stock",
);

async function setUser(userId) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
}

await setUser(customerId);
const key = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const { rows: submitted } = await db.query(
  "select public.submit_order($1, 'Test Customer', $2::jsonb, $3) as id",
  [branchId, JSON.stringify([{ variant_id: variantRows[0].id, quantity: 1 }]), key],
);
const orderId = submitted[0].id;
const { rows: retried } = await db.query(
  "select public.submit_order($1, 'Test Customer', $2::jsonb, $3) as id",
  [branchId, JSON.stringify([{ variant_id: variantRows[0].id, quantity: 1 }]), key],
);
assert.equal(retried[0].id, orderId, "same idempotency key returns the original order");
assert.equal(
  (await db.query("select reserved from public.branch_variants where branch_id = $1", [branchId])).rows[0].reserved,
  1,
  "retry does not reserve stock twice",
);

await setUser(ownerId);
await db.query(
  "select public.transition_order($1, 'accepted', '', 30, null, null)",
  [orderId],
);
const { rows: acceptedEvent } = await db.query(
  "select previous_status, new_status from public.order_events where order_id = $1 order by id desc limit 1",
  [orderId],
);
assert.equal(acceptedEvent[0].previous_status, "submitted");
assert.equal(acceptedEvent[0].new_status, "accepted");
const { rows: eventsBeforeRetry } = await db.query(
  "select count(*)::int as count from public.order_events where order_id = $1",
  [orderId],
);
await db.query("select public.transition_order($1, 'accepted', '', 30, null, null)", [orderId]);
assert.equal(
  (await db.query("select count(*)::int as count from public.order_events where order_id = $1", [orderId])).rows[0]
    .count,
  eventsBeforeRetry[0].count,
  "retrying a completed status transition does not add another event",
);
await db.query("select public.transition_order($1, 'preparing', '', null, null, null)", [orderId]);
await db.query("select public.transition_order($1, 'ready', '', null, null, null)", [orderId]);
await db.query(
  "select public.transition_order($1, 'collected', '', null, 'cash', $2)",
  [orderId, "dddddddd-dddd-4ddd-8ddd-dddddddddddd"],
);
assert.equal(
  (await db.query("select on_hand, reserved from public.branch_variants where branch_id = $1", [branchId])).rows[0]
    .on_hand,
  3,
  "collection consumes stock and clears reservation",
);
assert.equal((await db.query("select count(*)::int as count from public.payments where order_id = $1", [orderId])).rows[0].count, 1);
const stockKey = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const { rows: firstAdjustment } = await db.query(
  "select public.adjust_stock($1, $2, -1, 'counter_sale', $3) as balance",
  [branchId, variantRows[0].id, stockKey],
);
const { rows: retriedAdjustment } = await db.query(
  "select public.adjust_stock($1, $2, -1, 'counter_sale', $3) as balance",
  [branchId, variantRows[0].id, stockKey],
);
assert.equal(firstAdjustment[0].balance, 2);
assert.equal(retriedAdjustment[0].balance, 2, "stock adjustment retry does not deduct stock twice");
await assert.rejects(
  db.query("select public.adjust_stock($1, $2, -2, 'counter_sale', $3)", [branchId, variantRows[0].id, stockKey]),
  /Idempotency key was already used for a different adjustment/,
);
assert.equal(
  (await db.query("select on_hand from public.branch_variants where branch_id = $1", [branchId])).rows[0].on_hand,
  2,
  "reusing a stock idempotency key for different input does not mutate inventory",
);

await assert.rejects(
  db.query(
    "select public.transition_order($1, 'accepted', '', 30, null, null)",
    [orderId],
  ),
  /Invalid order status transition/,
  "completed orders cannot be transitioned again",
);

console.log("Database migration, seed SQL, idempotent ordering, stock lifecycle, and status history passed in PGlite.");
await db.close();
