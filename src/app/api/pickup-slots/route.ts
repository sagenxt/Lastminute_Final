import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const branchId = z.string().uuid().safeParse(new URL(request.url).searchParams.get("branchId"));
  if (!branchId.success) {
    return NextResponse.json({ error: "A valid branchId is required." }, { status: 400 });
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("public_pickup_slots")
      .select("id,starts_at,ends_at")
      .eq("branch_id", branchId.data)
      .eq("is_available", true)
      .order("starts_at")
      .limit(100);
    if (error) {
      console.error("Pickup slots query failed", error);
      return NextResponse.json({ error: "Could not load pickup times." }, { status: 500 });
    }
    const now = Date.now();
    const slots = (data ?? []).map((slot) => ({
      ...slot,
      custom_lead_available: new Date(slot.starts_at).getTime() >= now + 2 * 60 * 60 * 1000,
    }));
    return NextResponse.json({ slots }, { headers: { "Cache-Control": "private, max-age=15" } });
  } catch (error) {
    console.error("Pickup slots request failed", error);
    return NextResponse.json({ error: "Pickup service is not configured." }, { status: 503 });
  }
}
