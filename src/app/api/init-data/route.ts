import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const branchIdSchema = z.string().uuid();

/**
 * Combined endpoint for initial data load
 * Fetches menu, branches, and pickup slots in parallel
 * Reduces network requests from 3 to 1
 */
export async function GET(request: Request) {
  const branchId = branchIdSchema.safeParse(new URL(request.url).searchParams.get("branchId"));
  
  if (!branchId.success) {
    return NextResponse.json({ error: "A valid branchId is required." }, { status: 400 });
  }

  try {
    const supabase = await createSupabaseServerClient();

    // Fetch menu, branches, and pickup slots in parallel
    const [productResult, availabilityResult, branchesResult, pickupSlotsResult] = await Promise.all([
      // Menu products
      supabase
        .from("products")
        .select(
          "id,external_key,name,description,image_path,dietary_labels,sort_order,categories(name,sort_order),product_variants!inner(id,name,standard_price_paise,sort_order)",
        )
        .eq("status", "active")
        .eq("product_variants.is_active", true)
        .order("sort_order"),

      // Menu availability for specific branch
      supabase
        .from("branch_menu_availability")
        .select("variant_id,price_override_paise,is_available")
        .eq("branch_id", branchId.data),

      // Available branches
      supabase
        .from("branches")
        .select("id,name,slug,address,phone,opens_at,closes_at,is_ordering_open,status")
        .eq("status", "published")
        .order("name"),

      // Pickup slots for branch
      supabase
        .from("pickup_slots")
        .select("id,branch_id,starts_at,ends_at,custom_lead_available")
        .eq("branch_id", branchId.data)
        .gte("ends_at", new Date().toISOString()),
    ]);

    // Error handling
    if (productResult.error || availabilityResult.error) {
      console.error("Menu query failed", productResult.error ?? availabilityResult.error);
      return NextResponse.json({ error: "Could not load the menu." }, { status: 500 });
    }

    if (branchesResult.error) {
      console.error("Branches query failed", branchesResult.error);
      return NextResponse.json({ error: "Could not load branches." }, { status: 500 });
    }

    if (pickupSlotsResult.error) {
      console.error("Pickup slots query failed", pickupSlotsResult.error);
      return NextResponse.json({ error: "Could not load pickup slots." }, { status: 500 });
    }

    // Build availability map
    const availability = new Map(
      (availabilityResult.data ?? []).map((row) => [row.variant_id, row]),
    );

    // Format products response
    const products = (productResult.data ?? []).map((product) => {
      const categoryName = Array.isArray(product.categories)
        ? (product.categories[0]?.name ?? "Other")
        : (product.categories?.name ?? "Other");

      return {
        id: product.id,
        external_key: product.external_key,
        name: product.name,
        description: product.description,
        image_path: product.image_path,
        dietary_labels: product.dietary_labels,
        category_name: categoryName,
        product_variants: (product.product_variants ?? []).map((variant) => {
          const avail = availability.get(variant.id);
          return {
            id: variant.id,
            name: variant.name,
            price_paise: (avail?.price_override_paise ?? variant.standard_price_paise),
            is_available: avail?.is_available ?? true,
          };
        }),
      };
    });

    // Format branches response
    const branches = (branchesResult.data ?? []).map((branch) => ({
      id: branch.id,
      name: branch.name,
      slug: branch.slug,
      address: branch.address,
      phone: branch.phone,
      opens_at: branch.opens_at,
      closes_at: branch.closes_at,
      is_ordering_open: branch.is_ordering_open,
    }));

    // Format pickup slots response
    const pickupSlots = (pickupSlotsResult.data ?? []).map((slot) => ({
      id: slot.id,
      starts_at: slot.starts_at,
      ends_at: slot.ends_at,
      custom_lead_available: slot.custom_lead_available,
    }));

    return NextResponse.json({
      products,
      branches,
      pickupSlots,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Init data endpoint error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
