/**
 * Pre-Order Module - Main Export
 * Phase 1 Week 2 • Service Layer
 *
 * Usage:
 *   import { requestPreOrder, generateQuote, validatePreBooking } from '@/lib/preorder'
 */

// Exceptions & Error Handling
export {
  PreOrderException,
  BranchPauseException,
  BranchClosureException,
  CapacityExceededException,
  LeadTimeViolationException,
  checkBranchPause,
  checkEmergencyClosure,
  createFollowUpTask,
  pauseBranch,
  resumeBranch,
  scheduleEmergencyClosure,
  sendNotification,
  markNotificationAsRead,
  getUnreadNotificationCount,
} from './exceptions';

// Validation & Business Rules
export {
  type ValidationError,
  validateLeadTime,
  validateMaxAdvance,
  validateQuantity,
  validateBranchAvailability,
  validateSlotCapacity,
  validateAdvancePaymentRule,
  validatePreBooking,
  isWithinCustomizationWindow,
} from './validation';

// Core Booking Operations
export {
  type PreOrderItem,
  type CreatePreOrderRequest,
  type PreOrderResponse,
  requestPreOrder,
  generateQuote,
  confirmPreOrder,
  startPreparation,
  markReady,
  completePickup,
} from './booking';

// Capacity Management
export {
  type CapacityRule,
  type DailyCapacity,
  getBranchCapacityRules,
  getAvailableCapacity,
  reserveCapacity,
  confirmCapacityReservation,
  releaseCapacityHold,
  configureBranchCapacity,
  setDailyCapacity,
  getCapacityUtilization,
  expireOldHolds,
} from './capacity';

// Pricing & Calculations
export {
  type PricingBreakdown,
  type DiscountRule,
  calculateItemPrice,
  calculateTotalAmount,
  applyAdvancePaymentRule,
  validateDiscountCode,
  calculateBulkDiscount,
  generatePricingQuote,
  getPaymentSplit,
  calculateRefund,
  formatPrice,
  parsePriceInput,
} from './pricing';
