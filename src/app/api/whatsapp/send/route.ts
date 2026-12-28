import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { 
  sendWhatsAppNotification,
  type WhatsAppMessageType 
} from "@/lib/whatsapp-service";

const sendMessageSchema = z.object({
  preorder_id: z.string().uuid(),
  message_type: z.enum([
    "quotation_ready",
    "order_confirmed",
    "ready_for_pickup",
    "payment_reminder",
  ] as const),
});

type RequestBody = z.infer<typeof sendMessageSchema>;

export async function POST(request: Request) {
  try {
    // Parse and validate request body
    const body = await request.json().catch(() => null);
    const validation = sendMessageSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid request",
          details: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { preorder_id, message_type } = validation.data;

    // Verify user is authenticated and has permission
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

    // Fetch preorder data
    const { data: preorder, error: preorderError } = await supabase
      .from("preorders")
      .select(
        `
        id,
        customer_name,
        phone,
        email,
        branch_id,
        pickup_date,
        pickup_time,
        status,
        specification,
        branches (
          id,
          name,
          address
        )
      `
      )
      .eq("id", preorder_id)
      .single();

    if (preorderError || !preorder) {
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

    // Get branch info
    const branch = Array.isArray(preorder.branches) 
      ? preorder.branches[0] 
      : preorder.branches;
    
    // Prepare preorder data based on message type
    const preorderData: Record<string, any> = {
      order_id: preorder.id,
      branch_name: branch?.name || "",
    };

    if (preorder.specification) {
      const spec = preorder.specification as Record<string, any>;
      preorderData.item = spec.item_name || spec.type || "Your Order";
      preorderData.amount = spec.total_price || 0;
      preorderData.balance_amount = spec.balance_payment || 0;
      preorderData.approval_link = spec.approval_link || null;
    }

    if (preorder.pickup_date) {
      preorderData.pickup_date = new Date(preorder.pickup_date).toLocaleDateString(
        "en-IN"
      );
    }

    if (preorder.pickup_time) {
      preorderData.pickup_time = preorder.pickup_time;
    }

    if (branch?.address) {
      preorderData.address = branch.address;
    }

    // Send WhatsApp notification
    const result = await sendWhatsAppNotification(
      {
        customer_phone: preorder.phone,
        customer_name: preorder.customer_name || "Customer",
        message_type: message_type as WhatsAppMessageType,
        preorder_id: preorder.id,
        preorder_data: preorderData,
      },
      user.id
    );

    // Log the action
    console.log(
      `WhatsApp ${message_type} sent to ${preorder.phone} for preorder ${preorder.id}:`,
      result
    );

    // Update preorder notification status if needed
    if (result.success && message_type === "order_confirmed") {
      await supabase
        .from("preorders")
        .update({
          notification_sent_at: new Date().toISOString(),
          notification_status: "sent",
        })
        .eq("id", preorder.id)
        .select()
        .single();
    }

    return NextResponse.json(
      {
        success: result.success,
        message_id: result.message_id,
        status: result.status,
        message: result.error || "Message sent successfully",
      },
      { status: result.success ? 200 : 400 }
    );
  } catch (error) {
    console.error("WhatsApp send endpoint error:", error);
    return NextResponse.json(
      {
        error: "Failed to send WhatsApp message",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
