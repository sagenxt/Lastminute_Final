import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const publishSchema = z.object({
  branchId: z.union([z.string().uuid(), z.literal("all")]),
  variantId: z.string().uuid(),
  title: z.string().trim().min(1).max(100),
  endsAt: z.string().datetime({ offset: true }),
  discountType: z.enum(["price", "percent"]),
  discountValue: z.number().int().positive().max(2_000_000_000),
  allocation: z.number().int().positive().max(2_000_000_000).nullable(),
  requestId: z.string().uuid().optional(),
});
const stopSchema = z.object({ offerId: z.string().uuid() });

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return NextResponse.json({ error: "Sign in to manage deals." }, { status: 401 });
    }
    const { data: branches, error: branchError } = await supabase.rpc("deal_branches");
    if (branchError) {
      if (branchError.code === "PGRST202") {
        return NextResponse.json({ error: "Hot Deals require a database update before they can be managed." }, { status: 503 });
      }
      console.error("Deal branches query failed", branchError);
      return NextResponse.json({ error: "Could not load deal branches." }, { status: 500 });
    }
    const branchId = new URL(request.url).searchParams.get("branchId");
    if (!branchId) return NextResponse.json({ branches: branches ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
    if (branchId === "all") {
      const { data, error } = await supabase.rpc("all_branch_deal_history");
      if (error) {
        if (error.code === "PGRST202") return NextResponse.json({ error: "All-branch deals require a database update." }, { status: 503 });
        console.error("All-branch deals query failed", error);
        return NextResponse.json({ error: "Could not load all-branch deals." }, { status: 500 });
      }
      return NextResponse.json({ campaigns: data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (!z.string().uuid().safeParse(branchId).success) {
      return NextResponse.json({ error: "A valid branchId is required." }, { status: 400 });
    }
    if (!(branches ?? []).some((branch: { id: string }) => branch.id === branchId)) {
      return NextResponse.json({ error: "Owner or Admin permission required." }, { status: 403 });
    }
    const { data, error } = await supabase
      .from("offers")
      .select("id,title,status,starts_at,ends_at,offer_lines(variant_id,offer_price_paise,allocation,reserved,sold)")
      .eq("branch_id", branchId)
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Deals query failed", error);
      return NextResponse.json({ error: "Could not load deals." }, { status: 500 });
    }
    return NextResponse.json({ deals: data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Deals request failed", error);
    return NextResponse.json({ error: "Deal service is not configured." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const body = publishSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Deal details are invalid." }, { status: 400 });
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return NextResponse.json({ error: "Sign in to publish deals." }, { status: 401 });
    }
    const args = {
      p_variant_id: body.data.variantId,
      p_title: body.data.title,
      p_ends_at: body.data.endsAt,
      p_discount_type: body.data.discountType,
      p_discount_value: body.data.discountValue,
      p_allocation: body.data.allocation,
    };
    const { data, error } = body.data.requestId
      ? await supabase.rpc("publish_deal_once", { ...args, p_request_id: body.data.requestId,
        p_branch_id: body.data.branchId === "all" ? null : body.data.branchId })
      : body.data.branchId === "all"
        ? await supabase.rpc("publish_all_branch_deal", args)
        : await supabase.rpc("publish_deal", { ...args, p_branch_id: body.data.branchId });
    if (error) {
      console.error("Deal publication failed", error);
      if (error.code === "PGRST202") return NextResponse.json({ error: "All-branch deals require a database update." }, { status: 503 });
      return NextResponse.json({ error: error.message }, { status: error.code === "42501" ? 403 : 409 });
    }
    return NextResponse.json(body.data.requestId ? data : body.data.branchId === "all" ? { campaignId: data } : { offerId: data }, { status: 201 });
  } catch (error) {
    console.error("Deal publication request failed", error);
    return NextResponse.json({ error: "Deal service is not configured." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const body = stopSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Deal details are invalid." }, { status: 400 });
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return NextResponse.json({ error: "Sign in to stop deals." }, { status: 401 });
    }
    const { error } = await supabase.rpc("stop_deal", { p_offer_id: body.data.offerId });
    if (error) {
      console.error("Stopping deal failed", error);
      return NextResponse.json({ error: error.message }, { status: error.code === "42501" ? 403 : 409 });
    }
    return NextResponse.json({ stopped: true });
  } catch (error) {
    console.error("Deal stop request failed", error);
    return NextResponse.json({ error: "Deal service is not configured." }, { status: 503 });
  }
}
