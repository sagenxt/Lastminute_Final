import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const branchIdSchema = z.string().uuid();

export async function GET(request: Request) {
  const branchId = branchIdSchema.safeParse(new URL(request.url).searchParams.get("branchId"));
  if (!branchId.success) {
    return NextResponse.json({ error: "A valid branchId is required." }, { status: 400 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const [productResult, availabilityResult] = await Promise.all([
      supabase
        .from("products")
        .select(
          "id,external_key,name,description,image_path,sort_order,categories(name,sort_order),product_variants!inner(id,name,standard_price_paise,sort_order)",
        )
        .eq("status", "active")
        .eq("product_variants.is_active", true)
        .order("sort_order"),
      supabase
        .from("branch_menu_availability")
        .select("variant_id,price_override_paise,is_available")
        .eq("branch_id", branchId.data),
    ]);

    if (productResult.error || availabilityResult.error) {
      console.error("Menu query failed", productResult.error ?? availabilityResult.error);
      return NextResponse.json({ error: "Could not load the menu." }, { status: 500 });
    }

    const availability = new Map(
      (availabilityResult.data ?? []).map((row) => [row.variant_id, row]),
    );
    const menu = (productResult.data ?? [])
      .map((product) => ({
        ...product,
        product_variants: product.product_variants
          .filter((variant) => availability.has(variant.id))
          .map((variant) => {
            const branchAvailability = availability.get(variant.id);
            return {
              id: variant.id,
              name: variant.name,
              price_paise: branchAvailability?.price_override_paise ?? variant.standard_price_paise,
              available: branchAvailability?.is_available ?? false,
            };
          }),
      }))
      .filter((product) => product.product_variants.length > 0);

    return NextResponse.json({ products: menu }, { headers: { "Cache-Control": "private, max-age=15" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Server configuration error.";
    console.error("Menu request failed", message);
    return NextResponse.json({ error: "Menu service is not configured." }, { status: 503 });
  }
}
