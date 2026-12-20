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
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean not null default false, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text not null, name text not null, unique (bucket_id, name));
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated;
  grant select, insert, delete on storage.objects to authenticated;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    raw_user_meta_data jsonb not null default '{}'::jsonb,
    phone text,
    phone_confirmed_at timestamptz
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
`);
await db.exec(migration.replace(publicationBlock, ""));
await db.exec(await readFile(new URL("../supabase/migrations/20261220000100_hot_deals.sql", import.meta.url), "utf8"));
await db.exec(await readFile(new URL("../supabase/migrations/20261220000200_food_classification.sql", import.meta.url), "utf8"));
const catalogueMigration = await readFile(new URL("../supabase/migrations/20261220000300_catalogue_management.sql", import.meta.url), "utf8");
await db.exec(catalogueMigration);
await db.exec(catalogueMigration);
const allBranchDealsMigration = await readFile(new URL("../supabase/migrations/20261220000400_all_branch_deals.sql", import.meta.url), "utf8");
await db.exec(allBranchDealsMigration);
await db.exec(allBranchDealsMigration);
const whatsappDealsMigration = await readFile(new URL("../supabase/migrations/20261220000500_whatsapp_deals.sql", import.meta.url), "utf8");
await db.exec(whatsappDealsMigration);
await db.exec(whatsappDealsMigration);
const teamMenuImageMigration = await readFile(new URL("../supabase/migrations/20261220000600_team_menu_item_images.sql", import.meta.url), "utf8");
await db.exec(teamMenuImageMigration);
await db.exec(teamMenuImageMigration);
await db.exec(await readFile(new URL("../supabase/seed.sql", import.meta.url), "utf8"));

const customerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ownerId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const adminId = "cccccccc-cccc-4ccc-8ccc-cccccccccccd";
const staffId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc";
const branchOwnerId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbd";
const branchId = "33333333-3333-4333-8333-333333333331";
const businessId = "11111111-1111-4111-8111-111111111111";
const brandId = "22222222-2222-4222-8222-222222222222";

await db.query("insert into auth.users (id, phone) values ($1, '+919000000001'), ($2, '+919000000003')", [
  customerId,
  ownerId,
]);
await db.query("insert into auth.users (id) values ($1), ($2), ($3)", [adminId, staffId, branchOwnerId]);
await db.query("insert into public.platform_admins (user_id) values ($1)", [adminId]);
await db.query(
  "insert into public.business_memberships (user_id, business_id, role) values ($1, $2, 'owner')",
  [ownerId, businessId],
);
await db.query(
  "insert into public.business_memberships (user_id, business_id, role) values ($1, $2, 'staff')",
  [staffId, businessId],
);
await db.query(
  "insert into public.business_memberships (user_id, business_id, branch_id, role) values ($1, $2, $3, 'owner')",
  [branchOwnerId, businessId, branchId],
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

// Team branch access and prices must also work while ordering is paused.
const secondBranchId = "33333333-3333-4333-8333-333333333332";
const branchStaffId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbe";
await db.query("insert into auth.users (id) values ($1)", [branchStaffId]);
await db.query("insert into public.business_memberships (user_id, business_id, branch_id, role) values ($1, $2, $3, 'staff')", [branchStaffId, businessId, branchId]);
await db.query("update public.branches set status = 'paused', is_ordering_open = false where id = $1", [branchId]);
await db.query("update public.branch_variants set price_override_paise = 40000, on_hand = 0 where branch_id = $1 and variant_id = $2", [branchId, variantRows[0].id]);
const offer = await db.query(
  "insert into public.offers (business_id, branch_id, title, status, starts_at, ends_at, created_by) values ($1, $2, 'Team deal', 'active', now() - interval '1 minute', now() + interval '1 hour', $3) returning id",
  [businessId, branchId, ownerId],
);
await db.query("insert into public.offer_lines (offer_id, variant_id, offer_price_paise, allocation) values ($1, $2, 30000, 5)", [offer.rows[0].id, variantRows[0].id]);
await db.exec("set role authenticated");
await setUser(branchStaffId);
const teamBranches = await db.query("select * from public.team_menu_branches()");
assert.deepEqual(teamBranches.rows.map((row) => row.id), [branchId], "branch staff see only their assigned branch");
const teamMenu = (await db.query("select public.team_branch_menu($1) as menu", [branchId])).rows[0].menu;
const teamVariant = teamMenu.products.find((product) => product.id === productRows[0].id).product_variants[0];
assert.equal(teamMenu.branch.status, "paused");
assert.equal(teamVariant.regular_price_paise, 40000);
assert.equal(teamVariant.price_paise, 30000);
assert.equal(teamVariant.deal.title, "Team deal");
assert.equal(teamVariant.available, false, "sold-out prices remain visible");
await assert.rejects(db.query("select public.team_branch_menu($1)", [secondBranchId]), /Branch access required/);
await setUser(customerId);
assert.equal((await db.query("select * from public.team_menu_branches()")).rows.length, 0);
await assert.rejects(db.query("select public.team_branch_menu($1)", [branchId]), /Branch access required/);
await setUser(ownerId);
assert.ok((await db.query("select * from public.team_menu_branches()")).rows.some((row) => row.id === secondBranchId));
await setUser(adminId);
assert.ok((await db.query("select * from public.team_menu_branches()")).rows.length >= 4);
await db.exec("reset role");
await db.query("delete from public.offers where id = $1", [offer.rows[0].id]);
await db.query("update public.branches set status = 'published', is_ordering_open = true where id = $1", [branchId]);
await db.query("update public.branch_variants set price_override_paise = null, on_hand = 4 where branch_id = $1 and variant_id = $2", [branchId, variantRows[0].id]);

// Imported products are image-manageable only by business-wide owners and admins.
const imageObject = `${brandId}/${productRows[0].id}/aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa.webp`;
const secondImageObject = `${brandId}/${productRows[0].id}/aaaaaaaa-2222-4222-8222-aaaaaaaaaaaa.webp`;
await db.exec("set role authenticated");
for (const unauthorizedId of [customerId, branchStaffId, branchOwnerId]) {
  await setUser(unauthorizedId);
  await assert.rejects(db.query("select * from public.managed_item_images()"), /permission required/);
  await assert.rejects(db.query("select public.item_image_target($1)", [productRows[0].id]), /permission required/);
  await assert.rejects(db.query("select public.set_item_image($1, $2, null)", [productRows[0].id, imageObject]), /permission required/);
  await assert.rejects(db.query("insert into storage.objects (bucket_id, name) values ('catalogue-images', $1)", [imageObject]), /row-level security/);
}
await setUser(ownerId);
assert.ok((await db.query("select * from public.managed_item_images()")).rows.some((row) => row.id === productRows[0].id));
await assert.rejects(db.query("insert into storage.objects (bucket_id, name) values ('catalogue-images', $1)", [`${brandId}/${productRows[0].id}/invalid.svg`]), /row-level security/);
await db.query("insert into storage.objects (bucket_id, name) values ('catalogue-images', $1)", [imageObject]);
const firstPath = (await db.query("select public.set_item_image($1, $2, null) as path", [productRows[0].id, imageObject])).rows[0].path;
assert.equal(firstPath, `/api/item-images/${imageObject}`);
assert.equal((await db.query("delete from storage.objects where name = $1", [imageObject])).rowCount, 0, "the current image cannot be deleted");
await db.query("insert into storage.objects (bucket_id, name) values ('catalogue-images', $1)", [secondImageObject]);
await assert.rejects(db.query("select public.set_item_image($1, $2, null)", [productRows[0].id, secondImageObject]), /image changed/);
await db.query("select public.set_item_image($1, $2, $3)", [productRows[0].id, secondImageObject, firstPath]);
assert.equal((await db.query("delete from storage.objects where name = $1", [imageObject])).rowCount, 1, "replaced images can be cleaned up");
await db.query("insert into storage.objects (bucket_id, name) values ('catalogue-images', $1)", [imageObject]);
await assert.rejects(db.query("select public.set_item_image($1, $2, $3)", [productRows[0].id, imageObject, `/api/item-images/${secondImageObject}`]), /duplicate key/);
await db.exec("reset role");
await db.query("update public.products set image_path = null where id = $1", [productRows[0].id]);
await db.query("delete from storage.objects where name in ($1, $2)", [imageObject, secondImageObject]);

await db.query("update public.products set dietary_labels = array['gluten'] where id = $1", [productRows[0].id]);
await db.exec("set role authenticated");
for (const unauthorizedId of [customerId, staffId, branchOwnerId]) {
  await setUser(unauthorizedId);
  assert.equal((await db.query("select * from public.managed_food_products()")).rows.length, 0);
  await assert.rejects(db.query("select public.set_product_food_type($1, 'veg')", [productRows[0].id]), /Owner or Admin permission required/);
}
await setUser(ownerId);
assert.equal((await db.query("select * from public.managed_food_products()")).rows.length, 1);
await db.query("select public.set_product_food_type($1, 'egg')", [productRows[0].id]);
assert.deepEqual(
  (await db.query("select dietary_labels from public.products where id = $1", [productRows[0].id])).rows[0].dietary_labels,
  ["gluten", "non_vegetarian", "contains_egg"],
  "food classification preserves unrelated dietary labels",
);
await assert.rejects(db.query("select public.set_product_food_type($1, 'invalid')", [productRows[0].id]), /Invalid food type/);
await setUser(adminId);
await db.query("select public.set_product_food_type($1, 'veg')", [productRows[0].id]);
assert.deepEqual(
  (await db.query("select dietary_labels from public.products where id = $1", [productRows[0].id])).rows[0].dietary_labels,
  ["gluten", "vegetarian"],
);
await db.query("select public.set_product_food_type($1, 'unknown')", [productRows[0].id]);
assert.deepEqual(
  (await db.query("select dietary_labels from public.products where id = $1", [productRows[0].id])).rows[0].dietary_labels,
  ["gluten"],
);
await db.exec("reset role");

await db.exec("begin");
const branchIds = (await db.query("select id from public.branches where brand_id = $1 order by id", [brandId])).rows.map((row) => row.id);
const newVariants = [
  { name: "Small", pricePaise: 2500, stock: Object.fromEntries(branchIds.map((id) => [id, 3])) },
  { name: "Large", pricePaise: 5000, stock: Object.fromEntries(branchIds.map((id) => [id, 0])) },
];
const createItem = (branches, allBranches = false, variants = newVariants) =>
  db.query("select public.create_catalogue_product($1, $2, 'New cake', '', 'unknown', $3, $4, $5::jsonb) as id",
    [brandId, categoryRows[0].id, allBranches, branches, JSON.stringify(variants)]);
async function rejectsCatalogue(action, expected) {
  await db.exec("savepoint expected_failure");
  await assert.rejects(action(), expected);
  await db.exec("rollback to savepoint expected_failure");
}
await db.exec("set role authenticated");
for (const unauthorizedId of [customerId, staffId, branchOwnerId]) {
  await setUser(unauthorizedId);
  await rejectsCatalogue(() => createItem(branchIds, true), /Owner or Admin permission required/);
}
await setUser(ownerId);
await rejectsCatalogue(() => createItem([branchId], true), /Invalid product/);
await rejectsCatalogue(() => createItem(branchIds, true, [{ name: "Regular", pricePaise: 100, stock: {} }]), /valid stock quantity/);
assert.equal((await db.query("select count(*)::int as count from public.products where name = 'New cake'")).rows[0].count, 0, "invalid item creation rolls back");
const createdItem = (await createItem(branchIds, true)).rows[0].id;
await rejectsCatalogue(() => createItem(branchIds, true), /already exists/);
const catalogue = (await db.query("select public.managed_catalogue() as data")).rows[0].data;
const createdProduct = catalogue.products.find((product) => product.id === createdItem);
assert.equal(createdProduct.variants.length, 2);
assert.equal(createdProduct.variants[0].stock.length, branchIds.length);
const stock = createdProduct.variants[0].stock.find((row) => row.branch_id === branchId);
await db.query("select public.set_catalogue_stock($1, $2, 5, $3)", [createdProduct.variants[0].id, branchId, stock.version]);
await rejectsCatalogue(() => db.query("select public.set_catalogue_stock($1, $2, 6, $3)", [createdProduct.variants[0].id, branchId, stock.version]), /Stock changed/);
await setUser(staffId);
await rejectsCatalogue(() => db.query("select public.set_catalogue_branches($1, false, $2, $3)", [createdItem, [branchId], createdProduct.version]), /Owner or Admin permission required/);
await rejectsCatalogue(() => db.query("select public.set_catalogue_stock($1, $2, 6, $3)", [createdProduct.variants[0].id, branchId, stock.version + 1]), /Owner or Admin permission required/);
await setUser(ownerId);
await db.query("select public.set_catalogue_branches($1, false, $2, $3)", [createdItem, [branchId], createdProduct.version]);
await rejectsCatalogue(() => db.query("select public.set_catalogue_branches($1, true, $2, $3)", [createdItem, branchIds, createdProduct.version]), /Branch selection changed/);
await db.query("select public.set_catalogue_branches($1, true, $2, $3)", [createdItem, branchIds, createdProduct.version + 1]);
assert.equal((await db.query("select on_hand from public.branch_variants where variant_id = $1 and branch_id = $2", [createdProduct.variants[0].id, branchId])).rows[0].on_hand, 5);
const otherBranchId = branchIds.find((id) => id !== branchId);
const deal = (await db.query(
  "select public.publish_deal($1, $2, 'Test deal', now() + interval '1 hour', 'price', 2000, null) as id",
  [otherBranchId, createdProduct.variants[0].id],
)).rows[0].id;
await rejectsCatalogue(() => db.query("select public.set_catalogue_branches($1, false, $2, $3)", [createdItem, [branchId], createdProduct.version + 2]), /Stop active or scheduled deals/);
await db.query("select public.stop_deal($1)", [deal]);
await setUser(adminId);
const selectedItem = (await db.query("select public.create_catalogue_product($1, $2, 'Selected cake', '', 'veg', false, $3, $4::jsonb) as id",
  [brandId, categoryRows[0].id, [branchId], JSON.stringify([newVariants[0]])])).rows[0].id;
await db.exec("reset role");
const futureBranch = (await db.query(
  "insert into public.branches (business_id, brand_id, name, slug) values ($1, $2, 'Future', 'future') returning id",
  [businessId, brandId],
)).rows[0].id;
const futureStock = (await db.query("select on_hand from public.branch_variants where branch_id = $1 and variant_id = $2", [futureBranch, createdProduct.variants[0].id])).rows;
assert.equal(futureStock.length, 1);
assert.equal(futureStock[0].on_hand, 0, "future branches start with no stock");
assert.equal((await db.query("select count(*)::int as count from public.branch_variants bv join public.product_variants v on v.id = bv.variant_id where bv.branch_id = $1 and v.product_id = $2", [futureBranch, selectedItem])).rows[0].count, 0, "selected-branch items do not appear in future branches");
await db.exec("rollback");

await db.exec("begin");
const allVariant = (await db.query(
  "insert into public.product_variants (product_id, external_key, name, standard_price_paise) values ($1, 'all-deal', 'All deal', 50000) returning id",
  [productRows[0].id],
)).rows[0].id;
await db.query(
  `insert into public.branch_variants (branch_id, variant_id, on_hand, price_override_paise)
   values ($1, $4, 10, null), ($2, $4, 10, 30000), ($3, $4, 10, null)`,
  [branchIds[0], branchIds[1], branchIds[2], allVariant],
);
await setUser(ownerId);
await db.query(
  "select public.publish_deal($1, $2, 'Existing', now() + interval '1 hour', 'price', 25000, 2) as id",
  [branchIds[2], allVariant],
);
const publishAll = () => db.query(
  "select public.publish_all_branch_deal($1, 'Everywhere', now() + interval '1 hour', 'price', 35000, 3) as id",
  [allVariant],
);
await setUser(branchOwnerId);
await rejectsCatalogue(publishAll, /Business-wide Owner or Admin permission required/);
await setUser(staffId);
await rejectsCatalogue(publishAll, /Business-wide Owner or Admin permission required/);
await setUser(ownerId);
const campaignId = (await publishAll()).rows[0].id;
let results = (await db.query(
  "select branch_id, outcome, reason, offer_id from public.all_branch_deal_results where deal_id = $1 order by branch_id",
  [campaignId],
)).rows;
assert.deepEqual(results.map((row) => row.outcome), ["published", "skipped", "skipped", "skipped"]);
assert.match(results[1].reason, /below the regular price/);
assert.match(results[2].reason, /already has an active deal/);
assert.match(results[3].reason, /unavailable/);
assert.equal((await db.query("select allocation from public.offer_lines where offer_id = $1", [results[0].offer_id])).rows[0].allocation, 3);
const initialOffer = results[0].offer_id;
const futureDealBranch = (await db.query(
  "insert into public.branches (business_id, brand_id, name, slug) values ($1, $2, 'Deal future', 'deal-future') returning id",
  [businessId, brandId],
)).rows[0].id;
await db.query("insert into public.branch_variants (branch_id, variant_id, on_hand) values ($1, $2, 5)", [futureDealBranch, allVariant]);
await db.query("update public.branches set status = 'published', is_ordering_open = false where id = $1", [futureDealBranch]);
assert.equal((await db.query("select outcome from public.all_branch_deal_results where deal_id = $1 and branch_id = $2", [campaignId, futureDealBranch])).rows[0].outcome, "pending");
await setUser(customerId);
await db.query("update public.branches set is_ordering_open = true where id = $1", [futureDealBranch]);
await setUser(ownerId);
results = (await db.query("select outcome, offer_id from public.all_branch_deal_results where deal_id = $1 and branch_id = $2", [campaignId, futureDealBranch])).rows;
assert.equal(results[0].outcome, "published");
assert.equal((await db.query("select allocation from public.offer_lines where offer_id = $1", [results[0].offer_id])).rows[0].allocation, 3);
await db.query("select public.stop_deal($1)", [initialOffer]);
assert.equal((await db.query("select status from public.offers where id = $1", [results[0].offer_id])).rows[0].status, "active");
const skippedFuture = (await db.query(
  "insert into public.branches (business_id, brand_id, name, slug) values ($1, $2, 'Skipped future', 'skipped-future') returning id",
  [businessId, brandId],
)).rows[0].id;
await db.query("update public.branches set status = 'published' where id = $1", [skippedFuture]);
await db.query("insert into public.branch_variants (branch_id, variant_id, on_hand) values ($1, $2, 5)", [skippedFuture, allVariant]);
await db.query("update public.branches set status = 'paused' where id = $1", [skippedFuture]);
await db.query("update public.branches set status = 'published' where id = $1", [skippedFuture]);
assert.equal((await db.query("select outcome from public.all_branch_deal_results where deal_id = $1 and branch_id = $2", [campaignId, skippedFuture])).rows[0].outcome, "skipped");
const history = (await db.query("select public.all_branch_deal_history() as data")).rows[0].data;
assert.equal(history[0].branches.find((branch) => branch.name === "Skipped future").outcome, "skipped");
assert.equal(history[0].branches.find((branch) => branch.id === branchIds[0]).offer_status, "paused");
const percentVariant = (await db.query(
  "insert into public.product_variants (product_id, external_key, name, standard_price_paise) values ($1, 'all-percent', 'Percentage', 50000) returning id",
  [productRows[0].id],
)).rows[0].id;
await db.query(
  "insert into public.branch_variants (branch_id, variant_id, price_override_paise) values ($1, $3, null), ($2, $3, 30000)",
  [branchIds[0], branchIds[1], percentVariant],
);
const percentCampaign = (await db.query(
  "select public.publish_all_branch_deal($1, 'Percent', now() + interval '1 hour', 'percent', 1000, null) as id",
  [percentVariant],
)).rows[0].id;
const percentPrices = (await db.query(
  `select r.branch_id, l.offer_price_paise, l.allocation
   from public.all_branch_deal_results r join public.offer_lines l on l.offer_id = r.offer_id
   where r.deal_id = $1 order by r.branch_id`,
  [percentCampaign],
)).rows;
assert.deepEqual(percentPrices.map((row) => row.offer_price_paise), [45000, 27000]);
assert.ok(percentPrices.every((row) => row.allocation === null));
await setUser(customerId);
assert.deepEqual((await db.query("select public.all_branch_deal_history() as data")).rows[0].data, []);
await db.exec("rollback");

await db.exec("begin");
const whatsappCustomer = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const whatsappOptedOut = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef";
await db.query("insert into auth.users (id, phone) values ($1, '+919000000005'), ($2, '+919000000006')", [whatsappCustomer, whatsappOptedOut]);
await setUser(whatsappCustomer);
assert.equal((await db.query("select public.my_whatsapp_consent($1) as value", [branchIds[1]])).rows[0].value, false);
await rejectsCatalogue(() => db.query("select public.set_my_whatsapp_consent($1, true)", [branchIds[1]]), /verified mobile number/);
await db.query("update auth.users set phone_confirmed_at = now() where id in ($1, $2, $3)", [customerId, whatsappCustomer, whatsappOptedOut]);
await db.query("select public.set_my_whatsapp_consent($1, true)", [branchIds[1]]);
assert.equal((await db.query("select public.my_whatsapp_consent($1) as value", [branchIds[1]])).rows[0].value, true);
await db.query("select public.set_my_whatsapp_consent($1, false)", [branchIds[1]]);
assert.equal((await db.query("select count(*)::int as count from public.whatsapp_consent_events where user_id = $1", [whatsappCustomer])).rows[0].count, 2);
await db.query("delete from public.promotional_consents where user_id = $1", [whatsappCustomer]);
await db.query("insert into public.branch_variants (branch_id, variant_id, on_hand) values ($1, $2, 4)", [branchIds[1], variantRows[0].id]);
await db.query(
  `insert into public.promotional_consents (user_id, brand_id, branch_id, channel, opted_in, evidence)
   values ($1,$4,$5,'whatsapp',true,'test'), ($1,$4,$6,'whatsapp',true,'test'),
     ($2,$4,$6,'whatsapp',true,'test'), ($3,$4,$5,'whatsapp',false,'test')`,
  [customerId, whatsappCustomer, whatsappOptedOut, brandId, branchIds[0], branchIds[1]],
);
await setUser(ownerId);
await rejectsCatalogue(() => db.query("select public.set_whatsapp_platform(true)"), /Super Admin permission required/);
await db.query("select public.set_whatsapp_brand($1, true, '12345', 'hot_deal', 'en', 100)", [brandId]);
await rejectsCatalogue(
  () => db.query("select public.whatsapp_preview(null, $1, now() + interval '1 hour', 'price', 30000)", [variantRows[0].id]),
  /not configured or enabled/,
);
await setUser(adminId);
await db.query("select public.set_whatsapp_platform(true)");
await setUser(ownerId);
const preview = (await db.query("select public.whatsapp_preview(null, $1, now() + interval '1 hour', 'price', 30000) as data", [variantRows[0].id])).rows[0].data;
assert.equal(preview.recipientCount, 2, "preview deduplicates customers across branches and excludes opt-outs");
assert.equal(preview.estimatedCostPaise, 200);
const singlePreview = (await db.query("select public.whatsapp_preview($1, $2, now() + interval '1 hour', 'price', 30000) as data", [branchIds[0], variantRows[0].id])).rows[0].data;
assert.equal(singlePreview.recipientCount, 1, "branch consent is scoped to the applicable branch");
const otherBusiness = (await db.query("insert into public.businesses (name) values ('Other') returning id")).rows[0].id;
const otherBrand = (await db.query("insert into public.brands (business_id, name, slug) values ($1, 'Other', 'other') returning id", [otherBusiness])).rows[0].id;
const otherProduct = (await db.query("insert into public.products (brand_id, external_key, name) values ($1, 'other', 'Other') returning id", [otherBrand])).rows[0].id;
const otherVariant = (await db.query("insert into public.product_variants (product_id, external_key, name, standard_price_paise) values ($1, 'other', 'Other', 50000) returning id", [otherProduct])).rows[0].id;
await rejectsCatalogue(() => db.query("select public.whatsapp_preview($1, $2, now() + interval '1 hour', 'price', 30000)", [branchId, otherVariant]), /permission required/);
await setUser(staffId);
await rejectsCatalogue(() => db.query("select public.whatsapp_preview($1, $2, now() + interval '1 hour', 'price', 30000)", [branchId, variantRows[0].id]), /permission required/);
await setUser(branchOwnerId);
await rejectsCatalogue(() => db.query("select public.whatsapp_preview(null, $1, now() + interval '1 hour', 'price', 30000)", [variantRows[0].id]), /permission required/);
await db.exec("set role authenticated");
await rejectsCatalogue(() => db.query("select * from public.whatsapp_deal_recipients"), /permission denied/);
await rejectsCatalogue(() => db.query("select public.claim_whatsapp_recipient($1)", ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]), /permission denied/);
await db.exec("reset role");
await setUser(ownerId);
const publicationKey = "99999999-9999-4999-8999-999999999999";
const publishOnce = (title = "Notify deal") => db.query(
  "select public.publish_deal_once($1, null, $2, $3, now() + interval '1 hour', 'price', 30000, 4) as data",
  [publicationKey, variantRows[0].id, title],
);
const waCampaign = (await publishOnce()).rows[0].data.campaignId;
assert.equal((await publishOnce()).rows[0].data.campaignId, waCampaign, "publication retries reuse the same all-branch deal");
await rejectsCatalogue(() => publishOnce("Different"), /already used for different deal details/);
let waJob = (await db.query("select public.prepare_whatsapp_job(null, $1, 'A fresh deal') as data", [waCampaign])).rows[0].data;
assert.equal(waJob.recipientCount, 2);
await db.query("update public.promotional_consents set opted_in = false where user_id = $1 and branch_id = $2", [whatsappCustomer, branchIds[1]]);
await rejectsCatalogue(() => db.query("select public.confirm_whatsapp_job($1, 2, 200)", [waJob.jobId]), /recipients changed/);
waJob = (await db.query("select public.prepare_whatsapp_job(null, $1, 'A fresh deal') as data", [waCampaign])).rows[0].data;
assert.equal(waJob.recipientCount, 1);
await db.query("select public.confirm_whatsapp_job($1, 1, 100)", [waJob.jobId]);
await rejectsCatalogue(() => db.query("select public.confirm_whatsapp_job($1, 1, 100)", [waJob.jobId]), /already confirmed/);
await db.query("update public.promotional_consents set opted_in = false where user_id = $1", [customerId]);
await db.exec("set role service_role");
assert.equal((await db.query("select public.claim_whatsapp_recipient($1) as data", [waJob.jobId])).rows[0].data, null);
await db.exec("reset role");
const waStatus = (await db.query("select public.whatsapp_job_status($1) as data", [waJob.jobId])).rows[0].data;
assert.equal(waStatus.counts.skipped, 1, "withdrawn consent is rechecked before delivery");
await db.query("update public.promotional_consents set opted_in = true where user_id = $1 and branch_id = $2", [customerId, branchIds[0]]);
const duplicateJob = (await db.query("select public.prepare_whatsapp_job(null, $1, 'A fresh deal') as data", [waCampaign])).rows[0].data;
await rejectsCatalogue(() => db.query("select public.confirm_whatsapp_job($1, $2, $3)", [duplicateJob.jobId, duplicateJob.recipientCount, duplicateJob.estimatedCostPaise]), /whatsapp_confirmed_all_deal_unique/);
const secondOffer = (await db.query("select offer_id from public.all_branch_deal_results where deal_id = $1 and branch_id = $2", [waCampaign, branchIds[1]])).rows[0].offer_id;
await db.query("select public.stop_deal($1)", [secondOffer]);
await db.query("update public.promotional_consents set opted_in = true where user_id = $1 and branch_id = $2", [whatsappCustomer, branchIds[1]]);
await db.query("update public.promotional_consents set opted_in = true where user_id = $1 and branch_id = $2", [customerId, branchIds[1]]);
const individualOffer = (await db.query("select public.publish_deal($1, $2, 'Single branch', now() + interval '1 hour', 'price', 30000, 4) as id", [branchIds[1], variantRows[0].id])).rows[0].id;
const individualJob = (await db.query("select public.prepare_whatsapp_job($1, null, 'A fresh deal') as data", [individualOffer])).rows[0].data;
assert.equal(individualJob.recipientCount, 2);
await rejectsCatalogue(() => db.query("select public.confirm_whatsapp_job($1, 2, 999)", [individualJob.jobId]), /count or cost changed/);
await db.query("select public.confirm_whatsapp_job($1, 2, 200)", [individualJob.jobId]);
await db.exec("set role service_role");
const claimed = (await db.query("select public.claim_whatsapp_recipient($1) as data", [individualJob.jobId])).rows[0].data;
const claimedNext = (await db.query("select public.claim_whatsapp_recipient($1) as data", [individualJob.jobId])).rows[0].data;
assert.equal(claimed.branchId, branchIds[1]);
assert.notEqual(claimed.recipientId, claimedNext.recipientId, "parallel workers claim different recipients");
await db.query("select public.finish_whatsapp_recipient($1, 'test', null, null)", [claimed.recipientId]);
await db.query("select public.finish_whatsapp_recipient($1, 'test', null, null)", [claimedNext.recipientId]);
assert.equal((await db.query("select public.claim_whatsapp_recipient($1) as data", [individualJob.jobId])).rows[0].data, null);
await db.exec("reset role");
assert.equal((await db.query("select public.whatsapp_job_status($1) as data", [individualJob.jobId])).rows[0].data.counts.test, 2);
const revokeVariant = (await db.query(
  "insert into public.product_variants (product_id, external_key, name, standard_price_paise) values ($1, 'wa-revoke', 'Revoke test', 50000) returning id",
  [productRows[0].id],
)).rows[0].id;
await db.query("insert into public.branch_variants (branch_id, variant_id, on_hand) values ($1, $2, 4)", [branchId, revokeVariant]);
const revokeOffer = (await db.query("select public.publish_deal($1, $2, 'Revoke test', now() + interval '1 hour', 'price', 30000, 4) as id", [branchId, revokeVariant])).rows[0].id;
const revokeJob = (await db.query("select public.prepare_whatsapp_job($1, null, 'A fresh deal') as data", [revokeOffer])).rows[0].data;
await db.query("select public.confirm_whatsapp_job($1, $2, $3)", [revokeJob.jobId, revokeJob.recipientCount, revokeJob.estimatedCostPaise]);
await db.query("update public.business_memberships set is_active = false where user_id = $1", [ownerId]);
await rejectsCatalogue(() => db.query("select public.whatsapp_job_status($1)", [revokeJob.jobId]), /Notification not found/);
await db.exec("set role service_role");
assert.equal((await db.query("select public.claim_whatsapp_recipient($1) as data", [revokeJob.jobId])).rows[0].data, null);
await db.exec("reset role");
await db.query("update public.business_memberships set is_active = true where user_id = $1", [ownerId]);
assert.equal((await db.query("select public.whatsapp_job_status($1) as data", [revokeJob.jobId])).rows[0].data.counts.skipped, 1);
await db.exec("rollback");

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

const { rows: dealVariants } = await db.query(
  "insert into public.product_variants (product_id, external_key, name, standard_price_paise) values ($1, 'deal-test', 'Deal item', 50000) returning id",
  [productRows[0].id],
);
const dealVariantId = dealVariants[0].id;
await db.query("insert into public.branch_variants (branch_id, variant_id, on_hand) values ($1, $2, 20)", [branchId, dealVariantId]);
const publishDeal = (type, value, allocation) => db.query(
  "select public.publish_deal($1, $2, 'Test deal', now() + interval '1 day', $3, $4, $5) as id",
  [branchId, dealVariantId, type, value, allocation],
);
await setUser(customerId);
await assert.rejects(publishDeal("price", 30000, 2), /Owner or Admin permission required/);
await setUser(ownerId);
await assert.rejects(publishDeal("price", 50000, 2), /below the regular price/);
const fixedDeal = (await publishDeal("price", 30000, 2)).rows[0].id;
await assert.rejects(publishDeal("percent", 1000, null), /already has an active deal/);
await setUser(staffId);
await assert.rejects(publishDeal("price", 30000, 2), /Owner or Admin permission required/);
await assert.rejects(db.query("select public.stop_deal($1)", [fixedDeal]), /Owner or Admin permission required/);
await setUser(ownerId);
assert.equal(
  (await db.query("select offer_price_paise from public.public_offer_prices where offer_id = $1", [fixedDeal])).rows[0].offer_price_paise,
  30000,
);
await setUser(customerId);
await assert.rejects(
  db.query("select public.submit_order($1, 'Test Customer', $2::jsonb, $3)", [
    branchId, JSON.stringify([{ variant_id: dealVariantId, quantity: 1, expected_unit_price_paise: 50000 }]),
    "11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  ]),
  /Price changed; review your cart/,
);
assert.equal((await db.query("select reserved from public.offer_lines where offer_id = $1", [fixedDeal])).rows[0].reserved, 0);
await assert.rejects(
  db.query("select public.submit_order($1, 'Test Customer', $2::jsonb, $3)", [
    branchId, JSON.stringify([{ variant_id: dealVariantId, quantity: 3, expected_unit_price_paise: 30000 }]),
    "22222222-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  ]),
  /Offer allocation changed/,
);
const limitedOrder = (await db.query("select public.submit_order($1, 'Test Customer', $2::jsonb, $3) as id", [
  branchId, JSON.stringify([{ variant_id: dealVariantId, quantity: 2, expected_unit_price_paise: 30000 }]),
  "33333333-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
])).rows[0].id;
assert.equal((await db.query("select total_paise from public.orders where id = $1", [limitedOrder])).rows[0].total_paise, 60000);
assert.equal((await db.query("select count(*)::int as count from public.public_offer_prices where offer_id = $1", [fixedDeal])).rows[0].count, 0);
await setUser(ownerId);
await db.query("select public.transition_order($1, 'rejected', 'Test rejection')", [limitedOrder]);
assert.equal((await db.query("select reserved from public.offer_lines where offer_id = $1", [fixedDeal])).rows[0].reserved, 0);
await db.query("select public.stop_deal($1)", [fixedDeal]);
const unlimitedDeal = (await publishDeal("percent", 2500, null)).rows[0].id;
const unlimitedLine = (await db.query("select allocation, offer_price_paise from public.offer_lines where offer_id = $1", [unlimitedDeal])).rows[0];
assert.equal(unlimitedLine.allocation, null);
assert.equal(unlimitedLine.offer_price_paise, 37500);
await setUser(customerId);
const unlimitedOrder = (await db.query("select public.submit_order($1, 'Test Customer', $2::jsonb, $3) as id", [
  branchId, JSON.stringify([{ variant_id: dealVariantId, quantity: 3, expected_unit_price_paise: 37500 }]),
  "44444444-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
])).rows[0].id;
assert.equal((await db.query("select total_paise from public.orders where id = $1", [unlimitedOrder])).rows[0].total_paise, 112500);
await setUser(ownerId);
await db.query("select public.stop_deal($1)", [unlimitedDeal]);
await setUser(customerId);
await assert.rejects(
  db.query("select public.submit_order($1, 'Test Customer', $2::jsonb, $3)", [
    branchId, JSON.stringify([{ variant_id: dealVariantId, quantity: 1, expected_unit_price_paise: 37500 }]),
    "55555555-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  ]),
  /Price changed; review your cart/,
);
await setUser(adminId);
const adminDeal = (await publishDeal("percent", 1, null)).rows[0].id;
assert.equal(
  (await db.query("select offer_price_paise from public.public_offer_prices where offer_id = $1", [adminDeal])).rows[0].offer_price_paise,
  49995,
  "percentage deals retain fractional rupee prices",
);
await db.query("select public.stop_deal($1)", [adminDeal]);

console.log("Database migrations, ordering, stock lifecycle, authorization, and hot deals passed in PGlite.");
await db.close();
