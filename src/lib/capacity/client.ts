export interface CapacityCheckRequest {
  branchId: string;
  orderType: "scheduled" | "cake" | "bulk" | "box";
  pickupDate: string; // ISO date string (YYYY-MM-DD)
}

export interface CapacityCheckResponse {
  available: boolean;
  capacityPerDay?: number;
  ordersPlaced?: number;
  availableSlots?: number;
  reason?: string;
  nextAvailableDate?: string;
}

export async function checkCapacity(
  request: CapacityCheckRequest
): Promise<CapacityCheckResponse> {
  try {
    const response = await fetch("/api/preorders/check-capacity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const error = await response.json();
      return {
        available: false,
        reason: error.error || "Failed to check capacity",
      };
    }

    return await response.json();
  } catch (error) {
    console.error("Capacity check error:", error);
    return {
      available: false,
      reason: "Unable to check capacity. Please try again.",
    };
  }
}

export function mapBookingTypeToOrderType(
  bookingType: string
): "scheduled" | "cake" | "bulk" | "box" {
  switch (bookingType) {
    case "scheduled-order":
      return "scheduled";
    case "custom-cake":
      return "cake";
    case "bulk-order":
      return "bulk";
    case "snack-box":
      return "box";
    default:
      return "scheduled";
  }
}
