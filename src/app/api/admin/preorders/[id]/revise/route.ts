import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check admin/manager role
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("role, branch_id")
      .eq("id", user.id)
      .single();

    if (userError || !userData || (userData.role !== "admin" && userData.role !== "manager")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Get preorder
    const { data: preorder, error: preorderError } = await supabase
      .from("preorders")
      .select("*")
      .eq("id", id)
      .eq("branch_id", userData.branch_id)
      .single();

    if (preorderError || !preorder) {
      return NextResponse.json({ error: "Preorder not found" }, { status: 404 });
    }

    if (preorder.status !== "pending_quotation") {
      return NextResponse.json(
        { error: "Only pending quotations can be revised" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { final_price, advance_due, message } = body;

    // Update preorder status to awaiting revision response
    const { error: updateError } = await supabase
      .from("preorders")
      .update({
        status: "pending_quotation",
        revision_requested: true,
        revision_message: message || "Manager is revising your quotation",
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    // Log audit event
    await supabase.from("preorder_events").insert({
      preorder_id: id,
      status_new: "pending_quotation",
      notes: `Revision requested. Suggested Price: ₹${final_price ? (final_price / 100).toFixed(2) : "TBD"}, Suggested Advance: ₹${advance_due ? (advance_due / 100).toFixed(2) : "TBD"}`,
      created_by_user_id: user.id,
      created_at: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        success: true,
        message: "Revision request sent to customer",
        preorderId: id,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Failed to send revision request:", error);
    return NextResponse.json(
      { error: "Failed to send revision request" },
      { status: 500 }
    );
  }
}
