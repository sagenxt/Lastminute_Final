import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.LOCAL_DEMO_PASSWORD;
const host = new URL(url).hostname;

if (process.env.NODE_ENV === "production" || !["localhost", "127.0.0.1", "::1"].includes(host)) {
  throw new Error("Demo seeding is restricted to a local Supabase instance.");
}
if (!serviceKey) {
  throw new Error("Set SUPABASE_SERVICE_ROLE_KEY from `supabase status -o env` before seeding.");
}
if (!password || password.length < 6) {
  throw new Error("Set LOCAL_DEMO_PASSWORD to a local-only password of at least 6 characters before seeding.");
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const businessId = "11111111-1111-4111-8111-111111111111";
const brandId = "22222222-2222-4222-8222-222222222222";
const branches = [
  "33333333-3333-4333-8333-333333333331",
  "33333333-3333-4333-8333-333333333332",
  "33333333-3333-4333-8333-333333333333",
  "33333333-3333-4333-8333-333333333334",
];
const users = [
  { persona: "Customer", email: "customer1@yopmail.com", phone: "+919000000001", name: "Demo Customer 1", branchId: branches[0] },
  { persona: "Customer", email: "customer2@yopmail.com", phone: "+919000000002", name: "Demo Customer 2", branchId: branches[1] },
  { persona: "Customer", email: "customer3@yopmail.com", phone: "+919000000003", name: "Demo Customer 3", branchId: branches[2] },
  { persona: "Customer", email: "customer4@yopmail.com", phone: "+919000000004", name: "Demo Customer 4", branchId: branches[3] },
  { persona: "Staff", email: "staff1@yopmail.com", name: "Demo Staff 1", branchId: branches[0] },
  { persona: "Staff", email: "staff2@yopmail.com", name: "Demo Staff 2", branchId: branches[1] },
  { persona: "Staff", email: "staff3@yopmail.com", name: "Demo Staff 3", branchId: branches[2] },
  { persona: "Staff", email: "staff4@yopmail.com", name: "Demo Staff 4", branchId: branches[3] },
  { persona: "Owner", email: "owner1@yopmail.com", name: "Demo Owner 1" },
  { persona: "Owner", email: "owner2@yopmail.com", name: "Demo Owner 2" },
  { persona: "Owner", email: "owner3@yopmail.com", name: "Demo Owner 3" },
  { persona: "Owner", email: "owner4@yopmail.com", name: "Demo Owner 4" },
  { persona: "Admin", email: "admin@yopmail.com", name: "Demo Admin" },
];

async function checked(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function findUser(identity) {
  for (let page = 1; page <= 20; page += 1) {
    const result = await checked(supabase.auth.admin.listUsers({ page, perPage: 1000 }));
    const user = result.users.find((candidate) =>
      identity.email ? candidate.email === identity.email : candidate.phone === identity.phone,
    );
    if (user) return user;
    if (result.users.length < 1000) break;
  }
  return null;
}

async function ensureUser(identity) {
  const existing = await findUser(identity);
  const attributes = {
    ...(identity.email ? { email: identity.email, email_confirm: true } : {}),
    ...(identity.phone ? { phone: identity.phone, phone_confirm: true } : {}),
    password,
    user_metadata: { display_name: identity.name },
  };
  const result = existing
    ? await checked(supabase.auth.admin.updateUserById(existing.id, attributes))
    : await checked(supabase.auth.admin.createUser(attributes));
  const user = existing ?? result.user;
  await checked(
    supabase.from("profiles").upsert(
      { id: user.id, display_name: identity.name, phone: identity.phone ?? null },
      { onConflict: "id" },
    ),
  );
  if (identity.persona === "Admin") {
    await checked(supabase.from("platform_admins").upsert({ user_id: user.id }, { onConflict: "user_id" }));
  } else if (identity.persona === "Staff" || identity.persona === "Owner") {
    await checked(
      supabase.from("business_memberships").upsert(
        {
          user_id: user.id,
          business_id: businessId,
          branch_id: identity.branchId ?? null,
          role: identity.persona === "Owner" ? "owner" : "staff",
          is_active: true,
        },
        { onConflict: "user_id,business_id,branch_id" },
      ),
    );
  }
  return user.id;
}

for (const user of users) {
  user.id = await ensureUser(user);
}

const pickupSlots = [];
const now = new Date();
const istNow = new Date(now.getTime() + 330 * 60_000);
for (let offset = 0; offset < 7; offset += 1) {
  const date = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate() + offset));
  const localDate = date.toISOString().slice(0, 10);
  for (const branchId of branches) {
    for (let minutes = 6 * 60; minutes < 23 * 60; minutes += 30) {
      const start = new Date(`${localDate}T00:00:00.000Z`);
      start.setUTCMinutes(minutes - 330);
      const end = new Date(start.getTime() + 30 * 60_000);
      pickupSlots.push({
        branch_id: branchId,
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        cutoff_at: new Date(start.getTime() - 15 * 60_000).toISOString(),
        capacity: 10,
      });
    }
  }
}
for (let index = 0; index < pickupSlots.length; index += 500) {
  await checked(
    supabase.from("pickup_slots").upsert(pickupSlots.slice(index, index + 500), {
      onConflict: "branch_id,starts_at",
      ignoreDuplicates: true,
    }),
  );
}

const catalogue = JSON.parse(await readFile(new URL("../data/catalogue.json", import.meta.url), "utf8"));

function classifyFoodType(productName) {
  const name = productName.toLowerCase();
  
  // Non-vegetarian products (meat-based)
  if (name.includes("chicken") || name.includes("mutton") || name.includes("fish") || name.includes("prawns") || name.includes("shrimp")) {
    return ["non_vegetarian"];
  }
  
  // Explicitly egg products (but not "eggless")
  if (name.includes("egg") && !name.includes("eggless")) {
    return ["non_vegetarian", "contains_egg"];
  }
  
  // Vegetarian products
  if (name.includes("veg") || name.includes("paneer") || name.includes("panir") || name.includes("tofu") || name.includes("dhai") || name.includes("panipuri") || name.includes("chaat") || name.includes("puri") || name.includes("fries") || name.includes("pav") || name.includes("cutlet") || name.includes("samosa") || name.includes("bhaji") || name.includes("rice")) {
    return ["vegetarian"];
  }
  
  // Pastries, cakes, desserts - default to vegetarian in Indian bakery context
  if (name.includes("pastry") || name.includes("cake") || name.includes("brownie") || name.includes("mousse") || name.includes("mousse") || name.includes("wafer") || name.includes("cookie")) {
    if (name.includes("eggless")) return ["vegetarian"];
    // Don't assume eggs - most Indian bakeries offer eggless options
    return ["vegetarian"];
  }
  
  return [];
}

const categories = new Map();
for (const product of catalogue.products) {
  if (!categories.has(product.category)) {
    const row = await checked(
      supabase
        .from("categories")
        .upsert(
          { brand_id: brandId, name: product.category, sort_order: categories.size },
          { onConflict: "brand_id,name" },
        )
        .select("id")
        .single(),
    );
    categories.set(product.category, row.id);
  }

  const dietaryLabels = classifyFoodType(product.name);
  const productRow = await checked(
    supabase
      .from("products")
      .upsert(
        {
          brand_id: brandId,
          category_id: categories.get(product.category),
          external_key: product.product_key,
          name: product.name,
          image_path: product.image_url,
          dietary_labels: dietaryLabels,
          sort_order: product.product_id,
        },
        { onConflict: "brand_id,external_key" },
      )
      .select("id")
      .single(),
  );
  for (const [index, image] of product.images.entries()) {
    await checked(
      supabase.from("product_images").upsert(
        {
          product_id: productRow.id,
          image_path: `/${image.image_path}`,
          alt_text: image.image_name,
          sha256: image.sha256,
          sort_order: index,
        },
        { onConflict: "product_id,image_path" },
      ),
    );
  }
  const variants =
    product.category === "Cakes"
      ? (() => {
          const half = product.variants.find((variant) => variant.variant.includes("½"));
          const oneKg = product.variants.find((variant) => /^1\s*kg$/i.test(variant.variant));
          if (!half || !oneKg) throw new Error(`Cake ${product.product_key} is missing 0.5 kg or 1 kg source pricing.`);
          return Array.from({ length: 20 }, (_, index) => {
            const weight = (index + 1) / 2;
            const sourceVariant = weight === 0.5 ? half : weight === 1 ? oneKg : null;
            return {
              variant: `${weight.toFixed(1).replace(/\.0$/, "")} kg`,
              variant_key: sourceVariant?.variant_key ?? `${product.product_key}-${weight.toFixed(1).replace(".", "-")}kg`,
              price_paise: sourceVariant?.price_paise ?? Math.round(oneKg.price_paise * weight),
            };
          });
        })()
      : product.variants;

  for (const [variantIndex, variant] of variants.entries()) {
    const variantRow = await checked(
      supabase
        .from("product_variants")
        .upsert(
          {
            product_id: productRow.id,
            external_key: variant.variant_key,
            name: variant.variant,
            standard_price_paise: variant.price_paise,
            sort_order: variantIndex,
          },
          { onConflict: "product_id,external_key" },
        )
        .select("id")
        .single(),
    );
    for (const branchId of branches) {
      await checked(
        supabase.from("branch_variants").upsert(
          { branch_id: branchId, variant_id: variantRow.id, on_hand: 20, is_enabled: true },
          { onConflict: "branch_id,variant_id", ignoreDuplicates: true },
        ),
      );
    }
  }
}

console.log("Demo accounts created/updated (local only):");
for (const { persona, email, phone, name } of users) {
  console.log(`${persona}: ${name} | ${email ?? phone}`);
}
console.log(`Imported ${catalogue.products.length} products across ${categories.size} categories.`);
