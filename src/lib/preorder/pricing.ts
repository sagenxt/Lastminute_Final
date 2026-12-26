/**
 * Pre-Order Pricing & Calculations
 * Price quotes, discounts, taxes, advance payment rules
 *
 * Phase 1 Week 2 • Service Layer
 */

import { createClient } from '@supabase/supabase-js';

export interface PricingBreakdown {
  baseAmountPaise: number;
  discountPaise: number;
  taxPaise: number;
  finalAmountPaise: number;
  advanceDuePaise: number;
  balanceDuePaise: number;
}

export interface DiscountRule {
  code?: string;
  type: 'percentage' | 'fixed';
  value: number; // percentage or paise
}

/**
 * Calculate item total price
 */
export function calculateItemPrice(
  quantity: number,
  unitPricePaise: number,
  customizationChargePaise: number = 0
): number {
  return quantity * unitPricePaise + customizationChargePaise;
}

/**
 * Calculate total pre-order amount (all items + tax - discount)
 */
export function calculateTotalAmount(
  items: Array<{ quantity: number; unitPrice: number; customization?: number }>,
  discountRules: DiscountRule[] = [],
  taxPercentage: number = 0
): PricingBreakdown {
  // 1. Calculate base amount
  let baseAmountPaise = 0;
  for (const item of items) {
    baseAmountPaise += calculateItemPrice(
      item.quantity,
      item.unitPrice,
      item.customization || 0
    );
  }

  // 2. Apply discounts
  let totalDiscountPaise = 0;
  for (const discount of discountRules) {
    if (discount.type === 'percentage') {
      totalDiscountPaise += Math.round((baseAmountPaise * discount.value) / 100);
    } else {
      totalDiscountPaise += discount.value;
    }
  }

  // Don't discount below zero
  totalDiscountPaise = Math.min(totalDiscountPaise, baseAmountPaise);

  // 3. Apply tax on discounted amount
  const amountAfterDiscount = baseAmountPaise - totalDiscountPaise;
  const taxPaise = Math.round((amountAfterDiscount * taxPercentage) / 100);

  // 4. Final amount
  const finalAmountPaise = amountAfterDiscount + taxPaise;

  return {
    baseAmountPaise,
    discountPaise: totalDiscountPaise,
    taxPaise,
    finalAmountPaise,
    advanceDuePaise: finalAmountPaise, // Will be overridden by advance rule
    balanceDuePaise: 0,
  };
}

/**
 * Apply advance payment rule to pricing
 */
export function applyAdvancePaymentRule(
  pricing: PricingBreakdown,
  rule: 'NONE' | 'FULL' | 'PERCENTAGE_50' | 'PERCENTAGE_X',
  customPercentage: number = 0
): PricingBreakdown {
  let advanceDuePaise = 0;

  switch (rule) {
    case 'NONE':
      advanceDuePaise = 0;
      break;
    case 'FULL':
      advanceDuePaise = pricing.finalAmountPaise;
      break;
    case 'PERCENTAGE_50':
      advanceDuePaise = Math.round(pricing.finalAmountPaise * 0.5);
      break;
    case 'PERCENTAGE_X':
      advanceDuePaise = Math.round(
        (pricing.finalAmountPaise * customPercentage) / 100
      );
      break;
    default:
      advanceDuePaise = pricing.finalAmountPaise;
  }

  return {
    ...pricing,
    advanceDuePaise,
    balanceDuePaise: pricing.finalAmountPaise - advanceDuePaise,
  };
}

/**
 * Validate discount code and get discount rules
 * (Stub for future discount code system)
 */
export async function validateDiscountCode(
  code: string,
  businessId: string,
  orderAmountPaise: number,
  supabase: ReturnType<typeof createClient>
): Promise<DiscountRule | null> {
  // TODO: Implement discount codes table in Phase 1B
  // For now, return null (no discounts available)
  return null;
}

/**
 * Calculate bulk order discount (quantity-based)
 */
export function calculateBulkDiscount(
  quantity: number,
  unitPricePaise: number
): number {
  const totalValue = quantity * unitPricePaise;

  // Example: 10% off for orders > ₹5000
  if (totalValue > 500000) {
    return Math.round(totalValue * 0.1);
  }

  // 5% off for orders > ₹2000
  if (totalValue > 200000) {
    return Math.round(totalValue * 0.05);
  }

  return 0;
}

/**
 * Get pricing with all details for quote
 */
export async function generatePricingQuote(
  items: Array<{
    variantId: string;
    quantity: number;
    unitPricePaise: number;
    customizationPaise?: number;
  }>,
  branchId: string,
  discountCodeIfAny?: string,
  supabase: ReturnType<typeof createClient>
): Promise<PricingBreakdown> {
  // 1. Calculate base pricing
  const pricing = calculateTotalAmount(
    items,
    [],
    5 // 5% GST for India (adjust per region)
  );

  // 2. Check for bulk discount
  if (items.length === 1) {
    const bulkDiscount = calculateBulkDiscount(
      items[0].quantity,
      items[0].unitPricePaise
    );
    if (bulkDiscount > 0) {
      pricing.discountPaise += bulkDiscount;
      pricing.finalAmountPaise = Math.max(
        0,
        pricing.finalAmountPaise - bulkDiscount
      );
    }
  }

  // 3. Get advance payment rule for branch
  const { data: rule, error } = await supabase
    .from('branch_capacity_rules')
    .select('advance_payment_rule, advance_payment_paise')
    .eq('branch_id', branchId)
    .single();

  if (error && error.code !== 'PGRST116') throw error;

  const advanceRule = rule?.advance_payment_rule || 'FULL';
  const finalPricing = applyAdvancePaymentRule(pricing, advanceRule as any, 50);

  return finalPricing;
}

/**
 * Calculate payment split
 * Returns breakdown for customer-facing display
 */
export function getPaymentSplit(
  pricing: PricingBreakdown
): {
  advance: { amount: string; percentage: number };
  balance: { amount: string; percentage: number };
  total: string;
} {
  const totalRupees = pricing.finalAmountPaise / 100;
  const advanceRupees = pricing.advanceDuePaise / 100;
  const balanceRupees = pricing.balanceDuePaise / 100;

  return {
    advance: {
      amount: `₹${advanceRupees.toFixed(2)}`,
      percentage: Math.round((pricing.advanceDuePaise / pricing.finalAmountPaise) * 100),
    },
    balance: {
      amount: `₹${balanceRupees.toFixed(2)}`,
      percentage: Math.round((pricing.balanceDuePaise / pricing.finalAmountPaise) * 100),
    },
    total: `₹${totalRupees.toFixed(2)}`,
  };
}

/**
 * Refund calculation
 */
export async function calculateRefund(
  preorderId: string,
  refundReasonCode:
    | 'customer_cancel'
    | 'stock_unavailable'
    | 'quality_issue'
    | 'other',
  supabase: ReturnType<typeof createClient>
): Promise<{ refundAmountPaise: number; deductionsPaise: number }> {
  // 1. Fetch pre-order and payments
  const { data: preorder, error: preorderErr } = await supabase
    .from('preorders')
    .select('*')
    .eq('id', preorderId)
    .single();

  if (preorderErr) throw preorderErr;

  // 2. Get total paid
  const { data: payments, error: paymentsErr } = await supabase
    .from('preorder_payments')
    .select('amount_paise')
    .eq('preorder_id', preorderId)
    .eq('status', 'completed');

  if (paymentsErr) throw paymentsErr;

  const totalPaidPaise = payments.reduce(
    (sum: number, p: any) => sum + p.amount_paise,
    0
  );

  // 3. Calculate deductions based on reason
  let deductionPercentage = 0;

  switch (refundReasonCode) {
    case 'customer_cancel':
      // 10% cancellation fee if within 7 days of delivery
      const daysUntilDelivery = Math.floor(
        (new Date(preorder.delivery_date).getTime() - new Date().getTime()) /
          (1000 * 60 * 60 * 24)
      );
      deductionPercentage = daysUntilDelivery <= 7 ? 10 : 0;
      break;

    case 'quality_issue':
      deductionPercentage = 0; // Full refund
      break;

    case 'stock_unavailable':
      deductionPercentage = 0; // Full refund
      break;

    default:
      deductionPercentage = 5; // Default: 5% processing fee
  }

  const deductionsPaise = Math.round(
    (totalPaidPaise * deductionPercentage) / 100
  );
  const refundAmountPaise = totalPaidPaise - deductionsPaise;

  return {
    refundAmountPaise,
    deductionsPaise,
  };
}

/**
 * Format price for display (INR)
 */
export function formatPrice(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

/**
 * Parse price from user input
 */
export function parsePriceInput(input: string): number {
  const cleanInput = input.replace(/[^0-9.]/g, '');
  const rupees = parseFloat(cleanInput) || 0;
  return Math.round(rupees * 100);
}
