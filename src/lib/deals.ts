import { rupees } from "./menu";

type DealField = "branch" | "title" | "item" | "discount" | "endsAt" | "quantity";
export type DealErrors = Partial<Record<DealField, string>>;
type DealDraft = {
  branchId: string;
  title: string;
  variantId: string;
  regularPricePaise: number | null;
  compareRegularPrice?: boolean;
  discountType: "price" | "percent";
  discount: string;
  endsAt: string;
  quantityType: "limited" | "unlimited";
  quantity: string;
};

function scaledValue(value: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(result) && result > 0 && result <= 2_000_000_000 ? result : null;
}

export function validateDeal(draft: DealDraft, now: number) {
  const errors: DealErrors = {};
  const discountValue = scaledValue(draft.discount);
  const allocation = draft.quantityType === "unlimited" ? null : Number(draft.quantity);
  let endsAt: string | null = null;

  if (!draft.branchId) errors.branch = "Choose a branch.";
  if (!draft.title.trim()) errors.title = "Enter a deal title.";
  if (!draft.variantId || draft.regularPricePaise === null) errors.item = "Choose an item.";

  if (discountValue === null) {
    errors.discount = draft.discountType === "price"
      ? "Enter a deal price between ₹0.01 and ₹20,000,000, with up to two decimal places."
      : "Enter a discount greater than zero and less than 100%, with up to two decimal places.";
  } else if (draft.discountType === "percent" && discountValue >= 10000) {
    errors.discount = "Discount must be less than 100%.";
  } else if (draft.regularPricePaise !== null && draft.compareRegularPrice !== false) {
    if (draft.discountType === "price" && discountValue >= draft.regularPricePaise) {
      errors.discount = `Deal price must be lower than the regular price of ${rupees(draft.regularPricePaise)}.`;
    } else if (draft.discountType === "percent") {
      const reduction = Math.round(draft.regularPricePaise * discountValue / 10000);
      if (reduction === 0) errors.discount = "This discount is too small to reduce the price.";
      else if (reduction >= draft.regularPricePaise) errors.discount = "The discounted price must be greater than zero.";
    }
  }

  const end = draft.endsAt ? new Date(draft.endsAt) : new Date(now);
  if (!draft.endsAt) end.setHours(23, 59, 0, 0);
  if (Number.isNaN(end.getTime()) || end.getTime() <= now) {
    errors.endsAt = draft.endsAt
      ? "Choose an end time in the future."
      : "Today's 11:59 PM has passed. Choose an end time in the future.";
  } else {
    endsAt = end.toISOString();
  }
  if (allocation !== null && (!draft.quantity.trim() || !Number.isSafeInteger(allocation) || allocation < 1 || allocation > 2_000_000_000)) {
    errors.quantity = "Enter a whole quantity between 1 and 2,000,000,000.";
  }

  return { errors, discountValue, allocation, endsAt };
}
