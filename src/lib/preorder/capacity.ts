/**
 * Pre-Order Capacity Management
 * Reserve/release slots, production capacity planning
 *
 * Phase 1 Week 2 • Service Layer
 */

import { createClient } from '@supabase/supabase-js';

export interface CapacityRule {
  branchId: string;
  minQuantity: number;
  maxQuantity: number;
  minLeadTimeDays: number;
  maxAdvanceDays: number;
  dailyCapacity: number;
  advancePaymentRule: string;
  advancePaymentPaise: number;
}

export interface DailyCapacity {
  date: string;
  branchId: string;
  totalCapacity: number;
  confirmedBookings: number;
  reservedForHolds: number;
  availableCapacity: number;
}

/**
 * Get capacity rules for branch
 */
export async function getBranchCapacityRules(
  branchId: string,
  supabase: ReturnType<typeof createClient>
): Promise<CapacityRule | null> {
  const { data, error } = await supabase
    .from('branch_capacity_rules')
    .select('*')
    .eq('branch_id', branchId)
    .single();

  if (error && error.code === 'PGRST116') return null; // No rows
  if (error) throw error;

  return {
    branchId: data.branch_id,
    minQuantity: data.min_quantity,
    maxQuantity: data.max_quantity,
    minLeadTimeDays: data.min_lead_time_days,
    maxAdvanceDays: data.max_advance_days,
    dailyCapacity: data.daily_capacity,
    advancePaymentRule: data.advance_payment_rule,
    advancePaymentPaise: data.advance_payment_paise,
  };
}

/**
 * Calculate available capacity for a date
 */
export async function getAvailableCapacity(
  branchId: string,
  date: string, // YYYY-MM-DD
  supabase: ReturnType<typeof createClient>
): Promise<DailyCapacity> {
  // 1. Get capacity rule
  const rule = await getBranchCapacityRules(branchId, supabase);

  if (!rule) {
    throw new Error(`No capacity rules configured for branch ${branchId}`);
  }

  // 2. Get production capacity for date
  const { data: prodCapacity, error: prodErr } = await supabase
    .from('production_capacity')
    .select('capacity_units, booked_units, reserved_units')
    .eq('branch_id', branchId)
    .eq('capacity_date', date)
    .single();

  if (prodErr && prodErr.code !== 'PGRST116') throw prodErr;

  const totalCapacity = prodCapacity?.capacity_units || rule.dailyCapacity;
  const confirmedBookings = prodCapacity?.booked_units || 0;
  const reservedForHolds = prodCapacity?.reserved_units || 0;

  const availableCapacity = totalCapacity - confirmedBookings - reservedForHolds;

  return {
    date,
    branchId,
    totalCapacity,
    confirmedBookings,
    reservedForHolds,
    availableCapacity: Math.max(0, availableCapacity),
  };
}

/**
 * Reserve capacity for a slot hold (24-hour hold)
 * Returns hold ID or throws if capacity unavailable
 */
export async function reserveCapacity(
  preorderId: string,
  branchId: string,
  deliveryDate: string,
  quantityNeeded: number,
  supabase: ReturnType<typeof createClient>
): Promise<string> {
  // 1. Check availability
  const capacity = await getAvailableCapacity(branchId, deliveryDate, supabase);

  if (capacity.availableCapacity < quantityNeeded) {
    throw new Error(
      `Insufficient capacity. Available: ${capacity.availableCapacity}, Needed: ${quantityNeeded}`
    );
  }

  // 2. Create hold record
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 24);

  const { data: hold, error: holdErr } = await supabase
    .from('slot_holds')
    .insert({
      preorder_id: preorderId,
      branch_id: branchId,
      quantity_held: quantityNeeded,
      status: 'active',
      expires_at: expiresAt.toISOString(),
      created_at: new Date().toISOString(),
    })
    .select('*')
    .single();

  if (holdErr) throw holdErr;

  // 3. Update production capacity (reserved)
  await supabase
    .from('production_capacity')
    .upsert({
      branch_id: branchId,
      capacity_date: deliveryDate,
      reserved_units: 0, // Will be incremented
    })
    .select();

  // Increment reserved
  const { error: incrErr } = await supabase.rpc('increment_reserved_units', {
    p_branch_id: branchId,
    p_date: deliveryDate,
    p_quantity: quantityNeeded,
  });

  if (incrErr) {
    // If RPC not available, do manual update
    const { data: current } = await supabase
      .from('production_capacity')
      .select('reserved_units')
      .eq('branch_id', branchId)
      .eq('capacity_date', deliveryDate)
      .single();

    await supabase
      .from('production_capacity')
      .update({
        reserved_units: (current?.reserved_units || 0) + quantityNeeded,
      })
      .eq('branch_id', branchId)
      .eq('capacity_date', deliveryDate);
  }

  return hold.id;
}

/**
 * Confirm hold -> convert to booking
 * Move from "reserved" to "booked"
 */
export async function confirmCapacityReservation(
  holdId: string,
  supabase: ReturnType<typeof createClient>
): Promise<void> {
  // 1. Fetch hold
  const { data: hold, error: holdErr } = await supabase
    .from('slot_holds')
    .select('*')
    .eq('id', holdId)
    .single();

  if (holdErr) throw holdErr;

  // 2. Update hold status
  const { error: updateErr } = await supabase
    .from('slot_holds')
    .update({ status: 'confirmed' })
    .eq('id', holdId);

  if (updateErr) throw updateErr;

  // 3. Move quantity from reserved to booked
  const capacity = await supabase
    .from('production_capacity')
    .select('*')
    .eq('branch_id', hold.branch_id)
    .eq('capacity_date', hold.delivery_date)
    .single();

  if (capacity.data) {
    await supabase
      .from('production_capacity')
      .update({
        booked_units: (capacity.data.booked_units || 0) + hold.quantity_held,
        reserved_units: Math.max(
          0,
          (capacity.data.reserved_units || 0) - hold.quantity_held
        ),
      })
      .eq('branch_id', hold.branch_id)
      .eq('capacity_date', hold.delivery_date);
  }
}

/**
 * Release hold (customer didn't confirm)
 */
export async function releaseCapacityHold(
  holdId: string,
  supabase: ReturnType<typeof createClient>
): Promise<void> {
  // 1. Fetch hold
  const { data: hold, error: holdErr } = await supabase
    .from('slot_holds')
    .select('*')
    .eq('id', holdId)
    .single();

  if (holdErr) throw holdErr;

  // 2. Release hold
  const { error: releaseErr } = await supabase
    .from('slot_holds')
    .update({ status: 'released' })
    .eq('id', holdId);

  if (releaseErr) throw releaseErr;

  // 3. Decrement reserved from production capacity
  const { data: capacity } = await supabase
    .from('production_capacity')
    .select('reserved_units')
    .eq('branch_id', hold.branch_id)
    .eq('capacity_date', hold.delivery_date)
    .single();

  if (capacity) {
    await supabase
      .from('production_capacity')
      .update({
        reserved_units: Math.max(0, capacity.reserved_units - hold.quantity_held),
      })
      .eq('branch_id', hold.branch_id)
      .eq('capacity_date', hold.delivery_date);
  }
}

/**
 * Configure capacity for branch
 */
export async function configureBranchCapacity(
  branchId: string,
  rule: CapacityRule,
  supabase: ReturnType<typeof createClient>
): Promise<void> {
  const { error } = await supabase
    .from('branch_capacity_rules')
    .upsert({
      branch_id: branchId,
      min_quantity: rule.minQuantity,
      max_quantity: rule.maxQuantity,
      min_lead_time_days: rule.minLeadTimeDays,
      max_advance_days: rule.maxAdvanceDays,
      daily_capacity: rule.dailyCapacity,
      advance_payment_rule: rule.advancePaymentRule,
      advance_payment_paise: rule.advancePaymentPaise,
    });

  if (error) throw error;
}

/**
 * Set daily production capacity
 */
export async function setDailyCapacity(
  branchId: string,
  date: string,
  capacityUnits: number,
  supabase: ReturnType<typeof createClient>
): Promise<void> {
  const { error } = await supabase
    .from('production_capacity')
    .upsert({
      branch_id: branchId,
      capacity_date: date,
      capacity_units: capacityUnits,
      booked_units: 0,
      reserved_units: 0,
    });

  if (error) throw error;
}

/**
 * Get capacity utilization for period
 */
export async function getCapacityUtilization(
  branchId: string,
  startDate: string,
  endDate: string,
  supabase: ReturnType<typeof createClient>
): Promise<
  Array<{
    date: string;
    utilization: number; // 0-100%
    available: number;
  }>
> {
  const { data, error } = await supabase
    .from('production_capacity')
    .select('*')
    .eq('branch_id', branchId)
    .gte('capacity_date', startDate)
    .lte('capacity_date', endDate)
    .order('capacity_date', { ascending: true });

  if (error) throw error;

  return data.map((day: any) => ({
    date: day.capacity_date,
    utilization: Math.round(
      ((day.booked_units + day.reserved_units) / day.capacity_units) * 100
    ),
    available: Math.max(0, day.capacity_units - day.booked_units - day.reserved_units),
  }));
}

/**
 * Expire old holds (auto-cleanup)
 * Run periodically as background job
 */
export async function expireOldHolds(
  supabase: ReturnType<typeof createClient>
): Promise<number> {
  const now = new Date().toISOString();

  // 1. Get expired holds
  const { data: expiredHolds, error: selectErr } = await supabase
    .from('slot_holds')
    .select('*')
    .eq('status', 'active')
    .lt('expires_at', now);

  if (selectErr) throw selectErr;

  // 2. Release each hold
  for (const hold of expiredHolds || []) {
    try {
      await releaseCapacityHold(hold.id, supabase);
      
      await supabase
        .from('slot_holds')
        .update({ status: 'expired' })
        .eq('id', hold.id);
    } catch (e) {
      console.error(`Failed to expire hold ${hold.id}:`, e);
    }
  }

  return expiredHolds?.length || 0;
}
