import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { 
  sendWhatsAppNotification,
  type WhatsAppMessageType 
} from "@/lib/whatsapp-service";

const approvePreorderSchema = z.object({
  quotation_amount: z.number().positive("Amount must be positive").optional(),
  quotation_items: z.array(z.string()).optional(),
  send_whatsapp: z.boolean().default(true),
  approval_link: z.string().url().optional(),
  final_price: z.number().optional(),
  advance_due: z.number().optional(),
  override_discount_percentage: z.number().min(0).max(100).optional(),
  override_reason: z.string().optional(),
  tier_percentage: z.number().min(0).max(100).optional(),
  discount_amount: z.number().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // Parse and validate request
    const body = await request.json().catch(() => null);
    const validation = approvePreorderSchema.safeParse(body || {});

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid request",
          details: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    // Verify user is authenticated
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Fetch preorder with branch info
    const { data: preorder, error: fetchError } = await supabase
      .from("preorders")
      .select(
        `
        id,
        status,
        customer_name,
        phone,
        branch_id,
        pickup_date,
        pickup_time,
        specification,
        branches (
          id,
          name,
          address
        )
      `
      )
      .eq("id", id)
      .single();

    if (fetchError || !preorder) {
      return NextResponse.json(
        { error: "Pre-order not found" },
        { status: 404 }
      );
    }

    // Verify user has permission to approve this preorder
    const { data: staffBranches } = await supabase
      .from("staff_branches")
      .select("branch_id")
      .eq("user_id", user.id);

    const hasPermission =
      staffBranches?.some((sb) => sb.branch_id === preorder.branch_id) ||
      (user.user_metadata?.role === "admin");

    if (!hasPermission) {
      return NextResponse.json(
        { error: "Permission denied" },
        { status: 403 }
      );
    }

    // Use validation data or fallback to request data for backward compatibility
    const quotationAmount = validation.data.quotation_amount || validation.data.final_price || 0;
    const advanceDue = validation.data.advance_due || 0;
    const overrideDiscountPercentage = validation.data.override_discount_percentage;
    const tierPercentage = validation.data.tier_percentage;
    const discountAmount = validation.data.discount_amount;

    // Update preorder status to quoted
    const updatedSpec = {
      ...(preorder.specification || {}),
      quotation_amount: quotationAmount,
      quotation_items: validation.data.quotation_items,
      approval_link: validation.data.approval_link,
      tier_percentage: tierPercentage,
      discount_amount: discountAmount,
      override_discount_percentage: overrideDiscountPercentage,
      override_reason: validation.data.override_reason,
      final_discount_percentage: overrideDiscountPercentage || tierPercentage,
    };

    const { data: updatedPreorder, error: updateError } = await supabase
      .from("preorders")
      .update({
        status: "quoted",
        specification: updatedSpec,
        quoted_at: new Date().toISOString(),
        quoted_by_user_id: user.id,
        total_amount_paise: quotationAmount,
        advance_due_paise: advanceDue,
      })
      .eq("id", preorder.id)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json(
        { error: "Failed to update pre-order", details: updateError.message },
        { status: 400 }
      );
    }

    // Get branch info
    const branch = Array.isArray(preorder.branches) ? preorder.branches[0] : preorder.branches;

    let whatsappResult: { success: boolean; message_id?: string; status?: string; error?: string } = { 
      success: false, 
      error: "WhatsApp disabled" 
    };

    // Send WhatsApp notification if enabled
    if (validation.data.send_whatsapp && updatedPreorder) {
      const itemName =
        validation.data.quotation_items?.join(", ") ||
        (preorder.specification as Record<string, any>)?.item_name ||
        "Your Order";

      whatsappResult = await sendWhatsAppNotification(
        {
          customer_phone: preorder.phone,
          customer_name: preorder.customer_name || "Customer",
          message_type: "quotation_ready" as WhatsAppMessageType,
          preorder_id: preorder.id,
          preorder_data: {
            item: itemName,
            amount: quotationAmount || 0,
            approval_link: validation.data.approval_link,
          },
        },
        user.id
      );

      console.log(`Quotation WhatsApp sent for preorder ${preorder.id}:`, whatsappResult);
    }

    // Log audit event
    try {
      const overrideNote = overrideDiscountPercentage
        ? `, Discount Override: ${overrideDiscountPercentage}% (Reason: ${validation.data.override_reason || "No reason provided"})`
        : "";
      
      await supabase.from("preorder_events").insert({
        preorder_id: id,
        status_new: "quoted",
        notes: `Quotation approved. Amount: ₹${(quotationAmount / 100).toFixed(2)}, Advance: ₹${(advanceDue / 100).toFixed(2)}, Discount Tier: ${tierPercentage || 0}%${overrideNote}${whatsappResult.success ? ", WhatsApp sent" : ""}`,
        created_by_user_id: user.id,
        created_at: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error logging preorder event:", error);
    }

    return NextResponse.json(
      {
        success: true,
        preorder: {
          id: updatedPreorder.id,
          status: updatedPreorder.status,
          quotation_amount: quotationAmount,
          final_discount_percentage: overrideDiscountPercentage || tierPercentage,
          override_applied: !!overrideDiscountPercentage,
        },
        whatsapp: {
          sent: whatsappResult.success,
          message_id: whatsappResult.message_id,
          status: whatsappResult.status,
          error: whatsappResult.error,
        },
        message: "Pre-order approved and quotation sent",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin preorder approve error:", error);
    return NextResponse.json(
      {
        error: "Failed to approve pre-order",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
