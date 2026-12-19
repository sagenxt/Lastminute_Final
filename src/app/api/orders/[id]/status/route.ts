import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const transitionSchema = z.object({
  status: z.enum(["accepted", "preparing", "ready", "collected", "rejected"]),
  reason: z.string().max(300).optional(),
  etaMinutes: z.number().int().min(1).max(720).optional(),
  paymentMethod: z.enum(["cash", "upi"]).optional(),
  idempotencyKey: z.string().uuid().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid order ID." }, { status: 400 });
  }
  const body = transitionSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Order update is invalid.", details: body.error.flatten() }, { status: 400 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return NextResponse.json({ error: "Sign in to update orders." }, { status: 401 });
    }
    const { data, error } = await supabase.rpc("transition_order", {
      p_order_id: id,
      p_next_status: body.data.status,
      p_reason: body.data.reason ?? "",
      p_eta_minutes: body.data.etaMinutes ?? null,
      p_payment_method: body.data.paymentMethod ?? null,
      p_idempotency_key: body.data.idempotencyKey ?? null,
    });
    if (error) {
      console.error("Order transition failed", error);
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ order: data });
  } catch (error) {
    console.error("Order transition request failed", error);
    return NextResponse.json({ error: "Order service is not configured." }, { status: 503 });
  }
}
