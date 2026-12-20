import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuid = z.string().uuid();
const stock = z.number().int().min(0).max(100000);
const createSchema = z.object({
  brandId: uuid,
  categoryId: uuid,
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500),
  foodType: z.enum(["unknown", "veg", "non_veg", "egg"]),
  allBranches: z.boolean(),
  branchIds: z.array(uuid).min(1),
  variants: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    pricePaise: z.number().int().min(1).max(999999999),
    stock: z.record(uuid, stock),
  })).min(1).max(20),
});
const stockSchema = z.object({
  variantId: uuid,
  branchId: uuid,
  onHand: stock,
  version: z.number().int().positive(),
});
const branchesSchema = z.object({
  productId: uuid,
  allBranches: z.boolean(),
  branchIds: z.array(uuid).min(1),
  version: z.number().int().positive(),
});

function databaseError(error: { code?: string; message: string }) {
  if (error.code === "PGRST202") return NextResponse.json({ error: "Item management requires a database update." }, { status: 503 });
  if (error.code === "42501") return NextResponse.json({ error: "Business-wide Owner or Admin permission required." }, { status: 403 });
  if (error.code === "22023" || error.code === "23505" || error.code === "40001") {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  console.error("Item management failed", error);
  return NextResponse.json({ error: "Could not complete the item request." }, { status: 500 });
}

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user, error: authError } = await supabase.auth.getUser();
    if (authError || !user.user) return NextResponse.json({ error: "Sign in to manage items." }, { status: 401 });
    const { data, error } = await supabase.rpc("managed_catalogue");
    if (error) return databaseError(error);
    return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Item management request failed", error);
    return NextResponse.json({ error: "Item management service is not configured." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const body = createSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Check the item, sizes, prices, branches and stock." }, { status: 400 });
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user, error: authError } = await supabase.auth.getUser();
    if (authError || !user.user) return NextResponse.json({ error: "Sign in to add items." }, { status: 401 });
    const item = body.data;
    const { data, error } = await supabase.rpc("create_catalogue_product", {
      p_brand_id: item.brandId,
      p_category_id: item.categoryId,
      p_name: item.name,
      p_description: item.description,
      p_food_type: item.foodType,
      p_all_branches: item.allBranches,
      p_branch_ids: item.branchIds,
      p_variants: item.variants,
    });
    if (error) return databaseError(error);
    return NextResponse.json({ id: data }, { status: 201 });
  } catch (error) {
    console.error("Add item request failed", error);
    return NextResponse.json({ error: "Item management service is not configured." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const body = stockSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Enter a valid stock quantity." }, { status: 400 });
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user, error: authError } = await supabase.auth.getUser();
    if (authError || !user.user) return NextResponse.json({ error: "Sign in to update stock." }, { status: 401 });
    const { data: item } = body;
    const { error } = await supabase.rpc("set_catalogue_stock", {
      p_variant_id: item.variantId,
      p_branch_id: item.branchId,
      p_on_hand: item.onHand,
      p_version: item.version,
    });
    if (error) return databaseError(error);
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Item stock request failed", error);
    return NextResponse.json({ error: "Item management service is not configured." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const body = branchesSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Select at least one valid branch." }, { status: 400 });
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user, error: authError } = await supabase.auth.getUser();
    if (authError || !user.user) return NextResponse.json({ error: "Sign in to update item branches." }, { status: 401 });
    const { data: item } = body;
    const { error } = await supabase.rpc("set_catalogue_branches", {
      p_product_id: item.productId,
      p_all_branches: item.allBranches,
      p_branch_ids: item.branchIds,
      p_version: item.version,
    });
    if (error) return databaseError(error);
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Item branches request failed", error);
    return NextResponse.json({ error: "Item management service is not configured." }, { status: 503 });
  }
}
