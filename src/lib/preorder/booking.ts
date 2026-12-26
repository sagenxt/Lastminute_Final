/**
 * Pre-Order Booking Service
 * Core operations: request, quote, confirm, prepare, collect
 *
 * Phase 1 Week 2 • Service Layer
 */

import { createClient } from '@supabase/supabase-js';

export interface PreOrderItem {
  variant_id: string;
  quantity: number;
  base_price_paise: number;
  customization_notes?: string;
  design_reference_image_url?: string;
}

export interface CreatePreOrderRequest {
  customerId: string;
  branchId: string;
  pickupSlotId?: string;
  deliveryDate: Date;
  items: PreOrderItem[];
  customerNotes?: string;
  phoneNumber: string;
  emailAddress?: string;
  createdByUserId: string;
}

export interface PreOrderResponse {
  id: string;
  status: string;
  createdAt: Date;
  expiresAt: Date;
  items: PreOrderItem[];
  totalAmountPaise: number;
}

/**
 * Request a pre-order booking
 * Initial state: "requested"
 */
export async function requestPreOrder(
  req: CreatePreOrderRequest,
  supabase: ReturnType<typeof createClient>
): Promise<PreOrderResponse> {
  // Calculate total
  const totalAmountPaise = req.items.reduce(
    (sum, item) => sum + item.base_price_paise * item.quantity,
    0
  );

  // Slot hold expiry: 24 hours
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 24);

  // 1. Create pre-order record
  const { data: preorder, error: preorderError } = await supabase
    .from('preorders')
    .insert({
      customer_id: req.customerId,
      branch_id: req.branchId,
      pickup_slot_id: req.pickupSlotId,
      delivery_date: req.deliveryDate.toISOString().split('T')[0],
      status: 'requested',
      total_amount_paise: totalAmountPaise,
      advance_due_paise: 0, // Will be calculated in quote
      customer_phone: req.phoneNumber,
      customer_email: req.emailAddress,
      customer_notes: req.customerNotes,
      created_by_user_id: req.createdByUserId,
    })
    .select('*')
    .single();

  if (preorderError) throw preorderError;

  // 2. Create line items
  for (const item of req.items) {
    const { error: itemError } = await supabase
      .from('preorder_items')
      .insert({
        preorder_id: preorder.id,
        variant_id: item.variant_id,
        quantity: item.quantity,
        unit_price_paise: item.base_price_paise,
        total_price_paise: item.base_price_paise * item.quantity,
        customization_notes: item.customization_notes,
        design_reference_image_url: item.design_reference_image_url,
      });

    if (itemError) throw itemError;
  }

  // 3. Record event
  await recordPreOrderEvent(
    preorder.id,
    'requested',
    'Pre-order requested by customer',
    req.createdByUserId,
    supabase
  );

  // 4. Hold slot capacity (if pickup slot specified)
  if (req.pickupSlotId) {
    const holdExpiry = new Date();
    holdExpiry.setHours(holdExpiry.getHours() + 24);

    await supabase.from('slot_holds').insert({
      preorder_id: preorder.id,
      pickup_slot_id: req.pickupSlotId,
      quantity_held: req.items.reduce((sum, item) => sum + item.quantity, 0),
      status: 'active',
      expires_at: holdExpiry.toISOString(),
    });
  }

  return {
    id: preorder.id,
    status: 'requested',
    createdAt: new Date(preorder.created_at),
    expiresAt,
    items: req.items,
    totalAmountPaise,
  };
}

/**
 * Generate quotation
 * Transitions: requested → quoted
 */
export async function generateQuote(
  preorderId: string,
  advanceDuePaise: number,
  discountPaise: number = 0,
  taxPaise: number = 0,
  createdByUserId: string,
  supabase: ReturnType<typeof createClient>
): Promise<{ id: string; finalAmountPaise: number }> {
  // 1. Fetch current pre-order
  const { data: preorder, error: preorderErr } = await supabase
    .from('preorders')
    .select('*')
    .eq('id', preorderId)
    .single();

  if (preorderErr) throw preorderErr;

  if (preorder.status !== 'requested') {
    throw new Error('Can only quote pre-orders in "requested" state');
  }

  // 2. Calculate final amount
  const finalAmountPaise =
    preorder.total_amount_paise - discountPaise + taxPaise;

  // 3. Create quote record
  const { data: quote, error: quoteErr } = await supabase
    .from('preorder_quotes')
    .insert({
      preorder_id: preorderId,
      base_amount_paise: preorder.total_amount_paise,
      discount_paise: discountPaise,
      tax_paise: taxPaise,
      final_amount_paise: finalAmountPaise,
      advance_due_paise: advanceDuePaise,
      balance_due_paise: finalAmountPaise - advanceDuePaise,
      created_by_user_id: createdByUserId,
    })
    .select('*')
    .single();

  if (quoteErr) throw quoteErr;

  // 4. Update pre-order status and amounts
  const { error: updateErr } = await supabase
    .from('preorders')
    .update({
      status: 'quoted',
      total_amount_paise: finalAmountPaise,
      advance_due_paise: advanceDuePaise,
      updated_at: new Date().toISOString(),
    })
    .eq('id', preorderId);

  if (updateErr) throw updateErr;

  // 5. Record event
  await recordPreOrderEvent(
    preorderId,
    'quoted',
    `Quote generated: ₹${(finalAmountPaise / 100).toFixed(2)}`,
    createdByUserId,
    supabase
  );

  return {
    id: quote.id,
    finalAmountPaise,
  };
}

/**
 * Confirm pre-order after advance payment
 * Transitions: quoted → confirmed
 */
export async function confirmPreOrder(
  preorderId: string,
  advancePaidPaise: number,
  transactionId: string,
  confirmedByUserId: string,
  supabase: ReturnType<typeof createClient>
): Promise<void> {
  // 1. Fetch pre-order
  const { data: preorder, error: preorderErr } = await supabase
    .from('preorders')
    .select('*')
    .eq('id', preorderId)
    .single();

  if (preorderErr) throw preorderErr;

  if (preorder.status !== 'quoted') {
    throw new Error('Can only confirm quoted pre-orders');
  }

  if (advancePaidPaise < preorder.advance_due_paise) {
    throw new Error(
      `Insufficient advance. Required: ₹${(preorder.advance_due_paise / 100).toFixed(2)}, Provided: ₹${(advancePaidPaise / 100).toFixed(2)}`
    );
  }

  // 2. Record payment
  const { data: payment, error: paymentErr } = await supabase
    .from('preorder_payments')
    .insert({
      preorder_id: preorderId,
      amount_paise: advancePaidPaise,
      payment_method: 'razorpay', // Phase 1: manual processing
      transaction_id: transactionId,
      status: 'completed',
      operation_key: `payment-${preorderId}-${Date.now()}`, // Idempotency
    })
    .select('*')
    .single();

  if (paymentErr) throw paymentErr;

  // 3. Update pre-order
  const { error: updateErr } = await supabase
    .from('preorders')
    .update({
      status: 'confirmed',
      advance_paid_paise: advancePaidPaise,
      updated_at: new Date().toISOString(),
    })
    .eq('id', preorderId);

  if (updateErr) throw updateErr;

  // 4. Record event
  await recordPreOrderEvent(
    preorderId,
    'confirmed',
    `Payment received: ₹${(advancePaidPaise / 100).toFixed(2)}`,
    confirmedByUserId,
    supabase
  );
}

/**
 * Mark pre-order as "preparing"
 * Staff initiates preparation
 */
export async function startPreparation(
  preorderId: string,
  assignedStaffId: string,
  startedByUserId: string,
  supabase: ReturnType<typeof createClient>
): Promise<void> {
  // 1. Create staff assignment
  const dueAt = new Date();
  dueAt.setHours(dueAt.getHours() + 4); // 4-hour SLA

  await supabase.from('staff_assignments').insert({
    preorder_id: preorderId,
    assigned_to_user_id: assignedStaffId,
    assigned_by_user_id: startedByUserId,
    task_type: 'prepare',
    status: 'in_progress',
    start_time: new Date().toISOString(),
    promised_by: dueAt.toISOString(),
  });

  // 2. Update pre-order
  const { error: updateErr } = await supabase
    .from('preorders')
    .update({
      status: 'preparing',
      updated_at: new Date().toISOString(),
    })
    .eq('id', preorderId);

  if (updateErr) throw updateErr;

  // 3. Record event
  await recordPreOrderEvent(
    preorderId,
    'preparing',
    `Preparation started by ${assignedStaffId}`,
    startedByUserId,
    supabase
  );
}

/**
 * Mark pre-order as "ready"
 * Ready for customer pickup
 */
export async function markReady(
  preorderId: string,
  readyByUserId: string,
  supabase: ReturnType<typeof createClient>
): Promise<{ passCode: string }> {
  // 1. Generate pickup pass code
  const passCode = generatePassCode();

  // 2. Create pickup verification record
  await supabase.from('pickup_verification').insert({
    preorder_id: preorderId,
    pass_code: passCode,
    is_single_use: true,
    generated_at: new Date().toISOString(),
    status: 'valid',
  });

  // 3. Update pre-order
  const { error: updateErr } = await supabase
    .from('preorders')
    .update({
      status: 'ready',
      updated_at: new Date().toISOString(),
    })
    .eq('id', preorderId);

  if (updateErr) throw updateErr;

  // 4. Record event
  await recordPreOrderEvent(
    preorderId,
    'ready',
    `Ready for pickup. Pass code: ${passCode}`,
    readyByUserId,
    supabase
  );

  return { passCode };
}

/**
 * Complete pickup and collect balance payment
 * Transitions: ready → collected
 */
export async function completePickup(
  preorderId: string,
  passCode: string,
  balancePaidPaise: number,
  collectorName: string,
  verifiedByUserId: string,
  supabase: ReturnType<typeof createClient>
): Promise<void> {
  // 1. Verify pass code
  const { data: verification, error: verifyErr } = await supabase
    .from('pickup_verification')
    .select('*')
    .eq('preorder_id', preorderId)
    .eq('pass_code', passCode)
    .eq('status', 'valid')
    .single();

  if (verifyErr) throw verifyErr;

  if (verification.verified_at) {
    throw new Error('This pass code has already been used');
  }

  // 2. Record final payment
  if (balancePaidPaise > 0) {
    await supabase.from('preorder_payments').insert({
      preorder_id: preorderId,
      amount_paise: balancePaidPaise,
      payment_method: 'cash', // Phase 1: manual
      status: 'completed',
      operation_key: `balance-${preorderId}-${Date.now()}`,
    });
  }

  // 3. Mark verification as used
  const { error: verifyUpdateErr } = await supabase
    .from('pickup_verification')
    .update({
      verified_at: new Date().toISOString(),
      verified_by_user_id: verifiedByUserId,
      collector_name: collectorName,
      final_balance_due_paise: balancePaidPaise,
      final_payment_received_paise: balancePaidPaise,
      status: 'used',
    })
    .eq('id', verification.id);

  if (verifyUpdateErr) throw verifyUpdateErr;

  // 4. Update pre-order status
  const { error: updateErr } = await supabase
    .from('preorders')
    .update({
      status: 'collected',
      updated_at: new Date().toISOString(),
    })
    .eq('id', preorderId);

  if (updateErr) throw updateErr;

  // 5. Record event
  await recordPreOrderEvent(
    preorderId,
    'collected',
    `Collected by ${collectorName}. Balance: ₹${(balancePaidPaise / 100).toFixed(2)}`,
    verifiedByUserId,
    supabase
  );
}

/**
 * Record status change event
 * Internal audit log
 */
async function recordPreOrderEvent(
  preorderId: string,
  status: string,
  notes: string,
  createdByUserId: string,
  supabase: ReturnType<typeof createClient>
): Promise<void> {
  await supabase.from('preorder_events').insert({
    preorder_id: preorderId,
    status_new: status,
    notes,
    created_by_user_id: createdByUserId,
    created_at: new Date().toISOString(),
  });
}

/**
 * Generate unique pickup pass code
 * Format: PO-XXXXX (5 alphanumeric)
 */
function generatePassCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'PO-';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}
