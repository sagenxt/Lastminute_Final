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
    const [productResult, availabilityResult, versionResult] = await Promise.all([
      supabase
        .from("products")
        .select(
          "id,external_key,name,description,image_path,dietary_labels,sort_order,categories(name,sort_order),product_variants!inner(id,name,standard_price_paise,sort_order)",
        )
        .eq("status", "active")
        .eq("product_variants.is_active", true)
        .order("sort_order"),
      supabase
        .from("branch_menu_availability")
        .select("variant_id,price_override_paise,is_available")
        .eq("branch_id", branchId.data),
      supabase.rpc("hot_deals_version"),
    ]);

    if (productResult.error || availabilityResult.error || (versionResult.error && versionResult.error.code !== "PGRST202")) {
      console.error("Menu query failed", productResult.error ?? availabilityResult.error ?? versionResult.error);
      return NextResponse.json({ error: "Could not load the menu." }, { status: 500 });
    }
    const dealsReady = !versionResult.error && versionResult.data === 1;
    if (!versionResult.error && !dealsReady) {
      console.error("Unsupported Hot Deals database version", versionResult.data);
      return NextResponse.json({ error: "The Hot Deals database version is not supported." }, { status: 503 });
    }
    const dealResult = dealsReady
      ? await supabase.from("public_offer_prices").select("offer_id,variant_id,offer_price_paise,title,ends_at,remaining").eq("branch_id", branchId.data)
      : { data: [], error: null };
    if (dealResult.error) {
      console.error("Deal prices query failed", dealResult.error);
      return NextResponse.json({ error: "Could not load deal prices." }, { status: 500 });
    }

    const availability = new Map(
      (availabilityResult.data ?? []).map((row) => [row.variant_id, row]),
    );
    const deals = new Map<string, NonNullable<typeof dealResult.data>[number]>();
    for (const deal of dealResult.data ?? []) {
      if (deals.has(deal.variant_id)) {
        console.error("Conflicting active deals for variant", deal.variant_id);
        return NextResponse.json({ error: "Conflicting deals are configured. Please contact the branch." }, { status: 409 });
      }
      deals.set(deal.variant_id, deal);
    }
    for (const product of productResult.data ?? []) {
      for (const variant of product.product_variants) {
        const branchAvailability = availability.get(variant.id);
        const deal = deals.get(variant.id);
        if (branchAvailability && deal && deal.offer_price_paise >= (branchAvailability.price_override_paise ?? variant.standard_price_paise)) {
          console.error("Invalid active deal price for variant", variant.id);
          return NextResponse.json({ error: "A deal price is invalid. Please contact the branch." }, { status: 409 });
        }
      }
    }
    const menu = (productResult.data ?? [])
      .map((product) => ({
        ...product,
        product_variants: product.product_variants
          .filter((variant) => availability.has(variant.id))
          .map((variant) => {
            const branchAvailability = availability.get(variant.id);
            const regularPrice = branchAvailability?.price_override_paise ?? variant.standard_price_paise;
            const deal = deals.get(variant.id);
            return {
              id: variant.id,
              name: variant.name,
              price_paise: deal?.offer_price_paise ?? regularPrice,
              regular_price_paise: regularPrice,
              deal: deal ? { id: deal.offer_id, title: deal.title, ends_at: deal.ends_at, remaining: deal.remaining } : null,
              available: branchAvailability?.is_available ?? false,
            };
          }),
      }))
      .filter((product) => product.product_variants.length > 0);

    return NextResponse.json({ products: menu, dealsReady }, { headers: { "Cache-Control": "private, max-age=15" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Server configuration error.";
    console.error("Menu request failed", message);
    return NextResponse.json({ error: "Menu service is not configured." }, { status: 503 });
  }
}
