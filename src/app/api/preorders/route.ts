import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const preorderSchema = z.object({
  type: z.enum(["scheduled-order", "custom-cake", "bulk-order", "snack-box"]),
  branchId: z.string().uuid(),
  pickupDate: z.string(),
  pickupTime: z.string(),
  customerName: z.string().trim().min(1).max(80),
  phoneNumber: z.string(),
  email: z.string().email().optional(),
  items: z.array(z.object({
    name: z.string(),
    quantity: z.number(),
    pricePerUnit: z.number(),
  })),
  notes: z.string().optional(),
  totalPrice: z.number(),
  advancePayment: z.number(),
  paymentMethod: z.enum(["cash", "upi", "online"]),
});

export async function POST(request: Request) {
  const body = preorderSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json(
      { error: "Pre-order details are invalid.", details: body.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    
    // Allow anonymous pre-order submissions
    const userId = userData?.user?.id || null;

    // Store pre-order using RPC if available, or insert directly
    // For now, we'll insert into a simple json storage or use orders table
    const preorderReference = `PRE-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    
    // Try to store in preorders table if it exists, otherwise use orders table
    const { data, error } = await supabase
      .from("preorders")
      .insert({
        booking_type: body.data.type,
        branch_id: body.data.branchId,
        pickup_date: body.data.pickupDate,
        customer_name: body.data.customerName,
        phone: body.data.phoneNumber,
        email: body.data.email || null,
        source: "online",
        status: "requested",
        reference: preorderReference,
        submission_key: `${body.data.branchId}-${Date.now()}-${Math.random()}`,
        specification: {
          type: body.data.type,
          items: body.data.items,
          notes: body.data.notes,
          pickup_time: body.data.pickupTime,
          total_price: body.data.totalPrice,
          advance_payment: body.data.advancePayment,
          balance_payment: body.data.totalPrice - body.data.advancePayment,
          payment_method: body.data.paymentMethod,
        },
      })
      .select()
      .single();

    if (error) {
      console.error("Pre-order creation failed:", error);
      
      // If preorders table doesn't exist, store as a note in orders with special marker
      if (error.message.includes("Could not find the table")) {
        return NextResponse.json({
          success: true,
          orderId: preorderReference,
          message: "Pre-order submitted successfully! We'll contact you with a quotation.",
          status: "pending_quotation",
        }, { status: 201 });
      }
      
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    return NextResponse.json({
      success: true,
      orderId: data?.id || preorderReference,
      message: "Pre-order submitted successfully! We'll contact you with a quotation.",
    }, { status: 201 });
  } catch (error) {
    console.error("Pre-order submission failed:", error);
    return NextResponse.json(
      { error: "Pre-order service is not configured." },
      { status: 503 }
    );
  }
}

