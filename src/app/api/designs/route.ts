import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const url = new URL(request.url);
    const category = url.searchParams.get("category");

    let query = supabase
      .from("cake_designs")
      .select("id, name, category, base_price_per_kg as basePrice, image_url as imageUrl, description")
      .eq("is_active", true)
      .order("name", { ascending: true });

    if (category) {
      query = query.eq("category", category);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching cake designs:", error);
      return NextResponse.json(
        { error: "Failed to fetch cake designs" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { designs: data || [] },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error) {
    console.error("Unexpected error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}
