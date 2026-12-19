import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const adjustmentSchema = z.object({
  branchId: z.string().uuid(),
  variantId: z.string().uuid(),
  delta: z.number().int().min(-10000).max(10000).refine((value) => value !== 0),
  reason: z.enum(["opening_stock", "counter_sale", "waste", "correction"]),
  idempotencyKey: z.string().uuid(),
});

export async function POST(request: Request) {
  const body = adjustmentSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Stock adjustment is invalid.", details: body.error.flatten() }, { status: 400 });
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return NextResponse.json({ error: "Sign in to adjust stock." }, { status: 401 });
    }
    const { data, error } = await supabase.rpc("adjust_stock", {
      p_branch_id: body.data.branchId,
      p_variant_id: body.data.variantId,
      p_delta: body.data.delta,
      p_reason: body.data.reason,
      p_idempotency_key: body.data.idempotencyKey,
    });
    if (error) {
      console.error("Stock adjustment failed", error);
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ onHand: data });
  } catch (error) {
    console.error("Stock adjustment request failed", error);
    return NextResponse.json({ error: "Stock service is not configured." }, { status: 503 });
  }
}
