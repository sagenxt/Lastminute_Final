import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const checkCapacitySchema = z.object({
  branchId: z.string().uuid("Invalid branch ID"),
  orderType: z.enum(["scheduled", "cake", "bulk", "box"], {
    errorMap: () => ({ message: "Invalid order type" }),
  }),
  pickupDate: z.string().refine(
    (date) => !isNaN(Date.parse(date)),
    "Invalid pickup date"
  ),
});

type CapacityResponse = {
  available: boolean;
  capacityPerDay?: number;
  ordersPlaced?: number;
  availableSlots?: number;
  reason?: string;
  nextAvailableDate?: string;
};

export async function POST(request: Request): Promise<NextResponse<CapacityResponse | { error: string }>> {
  try {
    const body = await request.json().catch(() => null);
    const validation = checkCapacitySchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid request parameters", details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const { branchId, orderType, pickupDate } = validation.data;
    const pickupDateObj = new Date(pickupDate);
    
    // Ensure date is valid and not in the past
    if (pickupDateObj < new Date() && pickupDateObj.toDateString() !== new Date().toDateString()) {
      return NextResponse.json(
        { error: "Pickup date cannot be in the past" },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();

    // Check capacity using the database function
    const { data, error } = await supabase.rpc("check_capacity_available", {
      p_branch_id: branchId,
      p_order_date: pickupDateObj.toISOString().split("T")[0],
      p_order_type: orderType,
    });

    if (error) {
      console.error("Capacity check error:", error);
      return NextResponse.json(
        { error: "Failed to check capacity" },
        { status: 500 }
      );
    }

    if (!data || data.length === 0) {
      // No capacity configured for this order type
      return NextResponse.json({
        available: false,
        reason: "No capacity configuration for this order type",
        nextAvailableDate: undefined,
      });
    }

    const capacityData = data[0];

    // If not available, try to find next available date (up to 30 days ahead)
    let nextAvailableDate: string | undefined;
    if (!capacityData.available) {
      nextAvailableDate = await findNextAvailableDate(
        supabase,
        branchId,
        orderType,
        pickupDateObj
      );
    }

    return NextResponse.json({
      available: capacityData.available,
      capacityPerDay: capacityData.capacity_per_day,
      ordersPlaced: capacityData.orders_placed,
      availableSlots: capacityData.available_slots,
      reason: capacityData.reason,
      nextAvailableDate,
    });
  } catch (error) {
    console.error("Capacity check exception:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

async function findNextAvailableDate(
  supabase: any,
  branchId: string,
  orderType: string,
  startDate: Date
): Promise<string | undefined> {
  const maxDays = 30;
  
  for (let i = 1; i <= maxDays; i++) {
    const checkDate = new Date(startDate);
    checkDate.setDate(checkDate.getDate() + i);
    
    const { data, error } = await supabase.rpc("check_capacity_available", {
      p_branch_id: branchId,
      p_order_date: checkDate.toISOString().split("T")[0],
      p_order_type: orderType,
    });

    if (!error && data?.[0]?.available) {
      return checkDate.toISOString().split("T")[0];
    }
  }

  return undefined;
}
