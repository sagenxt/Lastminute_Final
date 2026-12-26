/**
 * Pre-Order Exception Handling
 * Pauses, Closures, and Business Rule Violations
 *
 * Phase 1 Week 2 • Service Layer
 */

import { createClient } from '@supabase/supabase-js';

export class PreOrderException {
  code: string;
  message: string;
  details?: any;

  constructor(code: string, message: string, details?: any) {
    this.code = code;
    this.message = message;
    this.details = details;
  }
}

export class BranchPauseException extends PreOrderException {
  constructor(reason: string, pausedUntil: Date, public branches?: string[]) {
    super(
      'BRANCH_PAUSED',
      `Branch is temporarily paused: ${reason}. Available from ${pausedUntil.toLocaleString()}`,
      { reason, pausedUntil, branches }
    );
  }
}

export class BranchClosureException extends PreOrderException {
  constructor(public closureDate: Date, public reason?: string) {
    super(
      'BRANCH_CLOSED',
      `Branch is closed on ${closureDate.toLocaleDateString()}. ${reason ? `Reason: ${reason}` : ''}`,
      { closureDate, reason }
    );
  }
}

export class CapacityExceededException extends PreOrderException {
  constructor(public itemType: string, available: number, requested: number) {
    super(
      'CAPACITY_EXCEEDED',
      `Insufficient capacity for ${itemType}. Available: ${available}, Requested: ${requested}`,
      { itemType, available, requested }
    );
  }
}

export class LeadTimeViolationException extends PreOrderException {
  constructor(public itemName: string, minDays: number, requestedDays: number) {
    super(
      'LEAD_TIME_VIOLATION',
      `${itemName} requires ${minDays} days advance notice. Only ${requestedDays} days available.`,
      { itemName, minDays, requestedDays }
    );
  }
}

/**
 * Check if branch is currently paused
 */
export async function checkBranchPause(
  branchId: string,
  supabase: ReturnType<typeof createClient>
): Promise<boolean> {
  const now = new Date();

  const { data, error } = await supabase
    .from('branch_pauses')
    .select('*')
    .eq('branch_id', branchId)
    .eq('status', 'active')
    .lte('pause_from', now.toISOString())
    .gte('pause_until', now.toISOString())
    .single();

  if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows

  if (data) {
    throw new BranchPauseException(
      data.pause_reason,
      new Date(data.pause_until)
    );
  }

  return false;
}

/**
 * Check if date is an emergency closure
 */
export async function checkEmergencyClosure(
  businessId: string,
  branchId: string,
  checkDate: Date,
  supabase: ReturnType<typeof createClient>
): Promise<boolean> {
  const dateStr = checkDate.toISOString().split('T')[0]; // YYYY-MM-DD

  const { data, error } = await supabase
    .from('emergency_closures')
    .select('*')
    .eq('business_id', businessId)
    .eq('closure_date', dateStr)
    .or(
      `affects_all_branches.eq.true,affected_branch_ids.cs.{${branchId}}`
    );

  if (error && error.code !== 'PGRST116') throw error;

  if (data && data.length > 0) {
    const closure = data[0];
    throw new BranchClosureException(
      new Date(closure.closure_date),
      closure.closure_reason
    );
  }

  return false;
}

/**
 * Escalate booking issue to follow-up task
 */
export async function createFollowUpTask(
  preorderId: string,
  category:
    | 'payment_pending'
    | 'design_feedback'
    | 'delivery_pending'
    | 'quality_issue',
  title: string,
  description: string,
  userId: string,
  priority: 'low' | 'medium' | 'high' | 'urgent' = 'medium',
  dueDays: number = 2,
  supabase: ReturnType<typeof createClient>
): Promise<string> {
  const dueAt = new Date();
  dueAt.setDate(dueAt.getDate() + dueDays);

  const { data, error } = await supabase
    .from('follow_up_tasks')
    .insert({
      preorder_id: preorderId,
      task_title: title,
      description,
      task_category: category,
      assigned_to_user_id: userId,
      created_by_user_id: userId,
      priority,
      due_at: dueAt.toISOString(),
      status: 'open',
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
}

/**
 * Record branch pause event
 */
export async function pauseBranch(
  branchId: string,
  reason: string,
  description: string,
  durationMinutes: number,
  createdByUserId: string,
  supabase: ReturnType<typeof createClient>
): Promise<string> {
  const now = new Date();
  const pauseUntil = new Date(now.getTime() + durationMinutes * 60000);

  const { data, error } = await supabase
    .from('branch_pauses')
    .insert({
      branch_id: branchId,
      pause_reason: reason,
      pause_description: description,
      pause_from: now.toISOString(),
      pause_until: pauseUntil.toISOString(),
      created_by_user_id: createdByUserId,
      status: 'active',
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
}

/**
 * Resume paused branch
 */
export async function resumeBranch(
  pauseId: string,
  supabase: ReturnType<typeof createClient>
): Promise<void> {
  const { error } = await supabase
    .from('branch_pauses')
    .update({
      status: 'resumed',
      resumed_at: new Date().toISOString(),
    })
    .eq('id', pauseId);

  if (error) throw error;
}

/**
 * Schedule emergency closure (holiday, stocktake)
 */
export async function scheduleEmergencyClosure(
  businessId: string,
  closureDate: Date,
  closureType: string,
  reason: string,
  affectsAllBranches: boolean,
  branchIds?: string[],
  createdByUserId?: string,
  supabase: ReturnType<typeof createClient>
): Promise<string> {
  const dateStr = closureDate.toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('emergency_closures')
    .insert({
      business_id: businessId,
      closure_date: dateStr,
      closure_type: closureType,
      closure_reason: reason,
      affects_all_branches: affectsAllBranches,
      affected_branch_ids: affectsAllBranches ? null : branchIds,
      created_by_user_id: createdByUserId,
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
}

/**
 * Send in-app notification
 */
export async function sendNotification(
  userId: string,
  type: string,
  title: string,
  message: string,
  actionUrl?: string,
  preorderId?: string,
  supabase: ReturnType<typeof createClient>
): Promise<string> {
  const { data, error } = await supabase
    .from('in_app_notifications')
    .insert({
      recipient_user_id: userId,
      notification_type: type,
      title,
      message,
      action_url: actionUrl,
      related_preorder_id: preorderId,
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
}

/**
 * Mark notification as read
 */
export async function markNotificationAsRead(
  notificationId: string,
  supabase: ReturnType<typeof createClient>
): Promise<void> {
  const { error } = await supabase
    .from('in_app_notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId);

  if (error) throw error;
}

/**
 * Get unread notification count for user
 */
export async function getUnreadNotificationCount(
  userId: string,
  supabase: ReturnType<typeof createClient>
): Promise<number> {
  const { data, error, count } = await supabase
    .from('in_app_notifications')
    .select('*', { count: 'exact' })
    .eq('recipient_user_id', userId)
    .is('read_at', null);

  if (error) throw error;
  return count || 0;
}
