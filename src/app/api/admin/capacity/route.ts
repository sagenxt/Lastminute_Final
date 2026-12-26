import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const updateCapacitySchema = z.object({
  branchId: z.string().uuid("Invalid branch ID"),
  orderType: z.enum(["scheduled", "cake", "bulk", "box"]),
  capacityPerDay: z.number().int().positive("Capacity must be positive"),
  startDate: z.string().refine((date) => !isNaN(Date.parse(date)), "Invalid start date"),
  endDate: z.string().refine((date) => !isNaN(Date.parse(date)), "Invalid end date").optional(),
  status: z.enum(["active", "suspended", "archived"]).optional(),
});

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const validation = updateCapacitySchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid request", details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    
    // Verify user is authenticated and is owner/admin
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { branchId, orderType, capacityPerDay, startDate, endDate, status } = validation.data;

    // Verify user owns this branch
    const { data: branchData, error: branchError } = await supabase
      .from("branches")
      .select("business_id")
      .eq("id", branchId)
      .single();

    if (branchError || !branchData) {
      return NextResponse.json(
        { error: "Branch not found" },
        { status: 404 }
      );
    }

    // Check if user is owner of this business
    const { data: businessData, error: businessError } = await supabase
      .from("businesses")
      .select("owner_id")
      .eq("id", branchData.business_id)
      .single();

    if (businessError || !businessData) {
      return NextResponse.json(
        { error: "Business not found" },
        { status: 404 }
      );
    }

    if (businessData.owner_id !== userData.user.id) {
      return NextResponse.json(
        { error: "Forbidden: You can only manage your own business capacity" },
        { status: 403 }
      );
    }

    // Get existing capacity limit to log changes
    const { data: existingData } = await supabase
      .from("branch_capacity_limits")
      .select("*")
      .eq("branch_id", branchId)
      .eq("order_type", orderType)
      .eq("status", "active")
      .gt("start_date", new Date(startDate).toISOString().split("T")[0])
      .single();

    // Update or create capacity limit
    const { data: capacityData, error: capacityError } = await supabase
      .from("branch_capacity_limits")
      .upsert(
        {
          branch_id: branchId,
          order_type: orderType,
          capacity_per_day: capacityPerDay,
          start_date: new Date(startDate).toISOString().split("T")[0],
          end_date: endDate ? new Date(endDate).toISOString().split("T")[0] : null,
          created_by_user_id: userData.user.id,
          updated_at: new Date().toISOString(),
          status: status || "active",
        },
        {
          onConflict: "branch_id,order_type,start_date",
        }
      )
      .select()
      .single();

    if (capacityError) {
      console.error("Capacity update error:", capacityError);
      return NextResponse.json(
        { error: "Failed to update capacity" },
        { status: 500 }
      );
    }

    // Log the change in audit trail
    await supabase.from("capacity_audit_log").insert({
      branch_id: branchId,
      action: existingData ? "updated" : "created",
      resource_type: "capacity_limit",
      resource_id: capacityData?.id,
      old_value: existingData || null,
      new_value: capacityData,
      user_id: userData.user.id,
      notes: `Capacity updated: ${orderType} - ${capacityPerDay} per day`,
    });

    return NextResponse.json({
      success: true,
      capacity: capacityData,
    });
  } catch (error) {
    console.error("Capacity update exception:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// GET endpoint to fetch current capacity limits for a business
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const branchId = url.searchParams.get("branchId");

    if (!branchId) {
      return NextResponse.json(
        { error: "Branch ID is required" },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();

    // Verify user is authenticated
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Fetch capacity limits with current order counts
    const { data: capacityData, error: capacityError } = await supabase
      .from("branch_capacity_limits")
      .select(
        `
        id,
        order_type,
        capacity_per_day,
        start_date,
        end_date,
        status,
        created_at,
        updated_at
      `
      )
      .eq("branch_id", branchId)
      .order("order_type", { ascending: true });

    if (capacityError) {
      return NextResponse.json(
        { error: "Failed to fetch capacity limits" },
        { status: 500 }
      );
    }

    // Fetch today's order counts
    const today = new Date().toISOString().split("T")[0];
    const { data: dailyCountData } = await supabase
      .from("preorder_daily_count")
      .select("order_type, orders_placed")
      .eq("branch_id", branchId)
      .eq("order_date", today);

    // Merge capacity with daily counts
    const result = capacityData?.map((capacity) => {
      const dailyCount = dailyCountData?.find(
        (dc) => dc.order_type === capacity.order_type
      );
      return {
        ...capacity,
        ordersPlacedToday: dailyCount?.orders_placed || 0,
        availableToday: Math.max(0, capacity.capacity_per_day - (dailyCount?.orders_placed || 0)),
      };
    }) || [];

    return NextResponse.json(result);
  } catch (error) {
    console.error("Capacity fetch exception:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
