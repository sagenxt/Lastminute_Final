import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: "Missing Supabase configuration" }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const businessId = "11111111-1111-4111-8111-111111111111";

    const { data, error } = await supabase
      .from("branches")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ branches: data });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { name, slug, address, phone, opens_at, closes_at } = await request.json();

    if (!name || !slug || !address) {
      return NextResponse.json({ error: "Missing required fields: name, slug, address" }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: "Missing Supabase configuration" }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const businessId = "11111111-1111-4111-8111-111111111111";
    const brandId = "22222222-2222-4222-8222-222222222222";

    const { data, error } = await supabase
      .from("branches")
      .insert({
        business_id: businessId,
        brand_id: brandId,
        name,
        slug,
        address,
        phone: phone || null,
        opens_at: opens_at || "06:00:00",
        closes_at: closes_at || "22:00:00",
        status: "draft",
        is_ordering_open: false,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, branch: data, message: `Branch "${name}" created successfully` });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}
