/**
 * Pre-Order Validation & Business Rules
 * Enforces lead times, quantities, capacity, payment rules
 *
 * Phase 1 Week 2 • Service Layer
 */

import { createClient } from '@supabase/supabase-js';
import {
  checkBranchPause,
  checkEmergencyClosure,
  LeadTimeViolationException,
  CapacityExceededException,
} from './exceptions';

export interface ValidationError {
  field: string;
  code: string;
  message: string;
}

/**
 * Validate lead time constraint
 * Returns error if delivery date < (today + min_lead_time_days)
 */
export async function validateLeadTime(
  variantId: string,
  deliveryDate: Date,
  supabase: ReturnType<typeof createClient>
): Promise<ValidationError | null> {
  const { data: variant, error } = await supabase
    .from('variants')
    .select('min_lead_time_days, name')
    .eq('id', variantId)
    .single();

  if (error) throw error;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const minDate = new Date(today);
  minDate.setDate(minDate.getDate() + (variant.min_lead_time_days || 1));

  if (deliveryDate < minDate) {
    return {
      field: 'delivery_date',
      code: 'LEAD_TIME_VIOLATION',
      message: `${variant.name} requires ${variant.min_lead_time_days} days advance notice`,
    };
  }

  return null;
}

/**
 * Validate max advance booking period
 * Returns error if delivery date > (today + max_advance_days)
 */
export async function validateMaxAdvance(
  variantId: string,
  deliveryDate: Date,
  supabase: ReturnType<typeof createClient>
): Promise<ValidationError | null> {
  const { data: variant, error } = await supabase
    .from('variants')
    .select('max_advance_days, name')
    .eq('id', variantId)
    .single();

  if (error) throw error;

  if (!variant.max_advance_days) return null; // No max limit

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + variant.max_advance_days);

  if (deliveryDate > maxDate) {
    return {
      field: 'delivery_date',
      code: 'ADVANCE_TOO_FAR',
      message: `${variant.name} can only be booked up to ${variant.max_advance_days} days in advance`,
    };
  }

  return null;
}

/**
 * Validate quantity constraints
 * Check min/max quantities per item type
 */
export async function validateQuantity(
  variantId: string,
  quantity: number,
  supabase: ReturnType<typeof createClient>
): Promise<ValidationError | null> {
  const { data: variant, error } = await supabase
    .from('variants')
    .select('min_quantity, max_quantity, name')
    .eq('id', variantId)
    .single();

  if (error) throw error;

  const minQty = variant.min_quantity || 1;
  if (quantity < minQty) {
    return {
      field: 'quantity',
      code: 'QUANTITY_BELOW_MIN',
      message: `Minimum quantity for ${variant.name} is ${minQty}`,
    };
  }

  const maxQty = variant.max_quantity;
  if (maxQty && quantity > maxQty) {
    return {
      field: 'quantity',
      code: 'QUANTITY_ABOVE_MAX',
      message: `Maximum quantity for ${variant.name} is ${maxQty}`,
    };
  }

  return null;
}

/**
 * Validate branch is accepting pre-orders
 * Checks: variant enabled + not paused + not closed
 */
export async function validateBranchAvailability(
  variantId: string,
  branchId: string,
  businessId: string,
  deliveryDate: Date,
  supabase: ReturnType<typeof createClient>
): Promise<ValidationError | null> {
  // Check variant enabled for pre-order
  const { data: variant, error } = await supabase
    .from('variants')
    .select('is_preorder_enabled, name')
    .eq('id', variantId)
    .single();

  if (error) throw error;

  if (!variant?.is_preorder_enabled) {
    return {
      field: 'variant',
      code: 'PREORDER_NOT_ENABLED',
      message: `${variant?.name || 'This item'} is not available for pre-order`,
    };
  }

  // Check branch pause
  try {
    await checkBranchPause(branchId, supabase);
  } catch (e: any) {
    if (e.code === 'BRANCH_PAUSED') {
      return {
        field: 'branch',
        code: 'BRANCH_PAUSED',
        message: e.message,
      };
    }
    throw e;
  }

  // Check emergency closure
  try {
    await checkEmergencyClosure(businessId, branchId, deliveryDate, supabase);
  } catch (e: any) {
    if (e.code === 'BRANCH_CLOSED') {
      return {
        field: 'delivery_date',
        code: 'BRANCH_CLOSED',
        message: e.message,
      };
    }
    throw e;
  }

  return null;
}

/**
 * Validate slot capacity
 * Check if requested pickup slot has available capacity
 */
export async function validateSlotCapacity(
  pickupSlotId: string,
  quantityNeeded: number,
  supabase: ReturnType<typeof createClient>
): Promise<ValidationError | null> {
  const { data: slot, error } = await supabase
    .from('pickup_slots')
    .select('preorder_capacity_available, preorder_capacity_booked')
    .eq('id', pickupSlotId)
    .single();

  if (error) throw error;

  const available =
    (slot.preorder_capacity_available || 0) - (slot.preorder_capacity_booked || 0);

  if (quantityNeeded > available) {
    return {
      field: 'pickup_slot',
      code: 'SLOT_CAPACITY_EXCEEDED',
      message: `Only ${available} units available in this slot`,
    };
  }

  return null;
}

/**
 * Validate advance payment rule
 * Returns required advance amount in paise
 */
export async function validateAdvancePaymentRule(
  branchId: string,
  totalAmountPaise: number,
  supabase: ReturnType<typeof createClient>
): Promise<{ required: number; error?: ValidationError }> {
  const { data: rule, error } = await supabase
    .from('branch_capacity_rules')
    .select('advance_payment_rule, advance_payment_paise')
    .eq('branch_id', branchId)
    .single();

  if (error && error.code !== 'PGRST116') throw error;

  if (!rule) {
    return {
      required: totalAmountPaise, // Fallback: 100% advance
    };
  }

  let requiredPaise = 0;

  switch (rule.advance_payment_rule) {
    case 'NONE':
      requiredPaise = 0;
      break;
    case 'FULL':
      requiredPaise = totalAmountPaise;
      break;
    case 'PERCENTAGE_50':
      requiredPaise = Math.ceil(totalAmountPaise * 0.5);
      break;
    case 'PERCENTAGE_X':
      requiredPaise = rule.advance_payment_paise || totalAmountPaise;
      break;
    default:
      requiredPaise = rule.advance_payment_paise || 0;
  }

  return { required: requiredPaise };
}

/**
 * Run all pre-booking validations
 * Returns array of validation errors (empty if all valid)
 */
export async function validatePreBooking(
  variantId: string,
  quantity: number,
  deliveryDate: Date,
  branchId: string,
  businessId: string,
  pickupSlotId: string | null,
  supabase: ReturnType<typeof createClient>
): Promise<ValidationError[]> {
  const errors: ValidationError[] = [];

  // Lead time
  const leadTimeErr = await validateLeadTime(variantId, deliveryDate, supabase);
  if (leadTimeErr) errors.push(leadTimeErr);

  // Max advance
  const maxAdvErr = await validateMaxAdvance(variantId, deliveryDate, supabase);
  if (maxAdvErr) errors.push(maxAdvErr);

  // Quantity
  const qtyErr = await validateQuantity(variantId, quantity, supabase);
  if (qtyErr) errors.push(qtyErr);

  // Branch availability
  const branchErr = await validateBranchAvailability(
    variantId,
    branchId,
    businessId,
    deliveryDate,
    supabase
  );
  if (branchErr) errors.push(branchErr);

  // Slot capacity
  if (pickupSlotId) {
    const slotErr = await validateSlotCapacity(
      pickupSlotId,
      quantity,
      supabase
    );
    if (slotErr) errors.push(slotErr);
  }

  return errors;
}

/**
 * Is date within customization window?
 * (For showing design upload option to customer)
 */
export function isWithinCustomizationWindow(
  deliveryDate: Date,
  variantId: string,
  supabase: ReturnType<typeof createClient>
): boolean {
  // Placeholder - actual logic depends on variant config
  // Typically: delivery_date - today > cutoff_days
  const daysUntilDelivery = Math.floor(
    (deliveryDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
  );

  return daysUntilDelivery > 2; // Customizable
}
