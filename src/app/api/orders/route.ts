import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const orderSchema = z.object({
  branchId: z.string().uuid(),
  customerName: z.string().trim().min(1).max(80),
  idempotencyKey: z.string().uuid(),
  pickupSlotId: z.string().uuid().nullable().optional(),
  specialInstructions: z.string().max(500).optional(),
  lines: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        quantity: z.number().int().min(1).max(100),
        expectedUnitPricePaise: z.number().int().positive().optional(),
        customizations: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .min(1)
    .max(30),
});

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return NextResponse.json({ error: "Sign in to view orders." }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("orders")
      .select("*,order_lines(*),order_events(*)")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      console.error("Orders query failed", error);
      return NextResponse.json({ error: "Could not load orders." }, { status: 500 });
    }
    return NextResponse.json({ orders: data });
  } catch (error) {
    console.error("Orders request failed", error);
    return NextResponse.json({ error: "Order service is not configured." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const body = orderSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Order details are invalid.", details: body.error.flatten() }, { status: 400 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return NextResponse.json({ error: "Sign in before placing an order." }, { status: 401 });
    }
    const { data, error } = await supabase.rpc("submit_order", {
      p_branch_id: body.data.branchId,
      p_customer_name: body.data.customerName,
      p_lines: body.data.lines.map((line) => ({
        variant_id: line.variantId,
        quantity: line.quantity,
        expected_unit_price_paise: line.expectedUnitPricePaise,
        customizations: line.customizations ?? {},
      })),
      p_idempotency_key: body.data.idempotencyKey,
      p_pickup_slot_id: body.data.pickupSlotId ?? null,
      p_special_instructions: body.data.specialInstructions ?? "",
    });
    if (error) {
      console.error("Order submission failed", error);
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ orderId: data }, { status: 201 });
  } catch (error) {
    console.error("Order submission request failed", error);
    return NextResponse.json({ error: "Order service is not configured." }, { status: 503 });
  }
}
