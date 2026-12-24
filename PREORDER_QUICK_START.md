# Pre-Order Module: Quick Start Guide for Developers

**Phase 1 Complete** ✅ Database + Services Ready  
**Next**: Build API endpoints and React components (Phase 1B)

---

## 📦 What's Available Now

### Database (Supabase PostgreSQL)
- ✅ 20 tables with indexes and RLS
- ✅ Full audit trail via events
- ✅ Payment ledger (append-only)
- ✅ Capacity planning tables
- ✅ Notifications queue

### Backend Services (TypeScript)
- ✅ Booking workflow (request → collect)
- ✅ Pricing & discounts
- ✅ Capacity reserve/release
- ✅ Validation rules
- ✅ Exception handling

### NOT Yet Available
- ❌ API endpoints
- ❌ React components
- ❌ Admin dashboard
- ❌ Email notifications
- ❌ Razorpay integration

---

## 🚀 Quick Start: Create Your First API Endpoint

### 1. Install Migrations
```bash
cd "Documents/Lastminute 2"
supabase db push
```

### 2. Create API Route (Next.js)
```typescript
// app/api/preorder/request/route.ts

import { createClient } from '@supabase/supabase-js';
import { 
  validatePreBooking, 
  requestPreOrder,
  generatePricingQuote 
} from '@/lib/preorder';

export async function POST(req: Request) {
  const supabase = createClient();
  const { items, branchId, deliveryDate, customerId } = await req.json();

  try {
    // 1. Validate business rules
    const errors = await validatePreBooking(
      items[0].variant_id,
      items[0].quantity,
      new Date(deliveryDate),
      branchId,
      businessId, // from customer's business
      null, // pickupSlotId
      supabase
    );

    if (errors.length > 0) {
      return Response.json({ errors }, { status: 400 });
    }

    // 2. Calculate pricing
    const pricing = await generatePricingQuote(
      items,
      branchId,
      null, // no discount code
      supabase
    );

    // 3. Request pre-order
    const booking = await requestPreOrder({
      customerId,
      branchId,
      deliveryDate: new Date(deliveryDate),
      items,
      phoneNumber: "9876543210",
      createdByUserId: customerId,
    }, supabase);

    return Response.json({
      preorderId: booking.id,
      status: booking.status,
      totalAmount: booking.totalAmountPaise,
      pricing,
    });

  } catch (error: any) {
    console.error('Pre-order error:', error);
    return Response.json(
      { error: error.message },
      { status: 500 }
    );
  }
}
```

### 3. Test in Postman
```bash
POST http://localhost:3000/api/preorder/request
Content-Type: application/json

{
  "customerId": "user-uuid",
  "branchId": "branch-uuid",
  "businessId": "business-uuid",
  "deliveryDate": "2026-12-24",
  "items": [
    {
      "variant_id": "variant-uuid",
      "quantity": 1,
      "unitPrice": 50000,
      "customization": 10000
    }
  ]
}

Response:
{
  "preorderId": "po-uuid",
  "status": "requested",
  "totalAmount": 60000,
  "pricing": {
    "baseAmount": 60000,
    "discount": 0,
    "tax": 3000,
    "final": 63000,
    "advanceDue": 31500,
    "balanceDue": 31500
  }
}
```

---

## 🎯 Common Workflows

### Workflow 1: Customer Request → Quote → Pay

```typescript
// Step 1: Customer requests (endpoint above)
const booking = await requestPreOrder({ ... }, supabase);
const preorderId = booking.id;

// Step 2: Admin generates quote
import { generateQuote } from '@/lib/preorder';

const quote = await generateQuote(
  preorderId,
  pricing.advanceDuePaise, // advance amount
  0,                        // discount
  pricing.taxPaise,         // tax
  adminUserId,
  supabase
);

// Step 3: Customer pays (via Razorpay/manual in Phase 1)
// Payment verification happens in next endpoint

// Step 4: Confirm after payment
import { confirmPreOrder } from '@/lib/preorder';

await confirmPreOrder(
  preorderId,
  pricing.advanceDuePaise, // amount paid
  "razorpay_txn_123",      // transaction ID
  adminUserId,
  supabase
);
```

### Workflow 2: Staff Preparation → Ready → Collect

```typescript
import { 
  startPreparation, 
  markReady, 
  completePickup 
} from '@/lib/preorder';

// Step 1: Staff starts preparation
await startPreparation(preorderId, staffUserId, staffUserId, supabase);

// Step 2: Work happens (tracked via staff_assignments)
// Can check progress with:
const { data: assignment } = await supabase
  .from('staff_assignments')
  .select('*')
  .eq('preorder_id', preorderId)
  .single();

// Step 3: Mark as ready when done
const { passCode } = await markReady(preorderId, staffUserId, supabase);
console.log('Share this code with customer:', passCode); // e.g., "PO-A7K2X"

// Step 4: Verify pickup using pass code
await completePickup(
  preorderId,
  "PO-A7K2X",           // pass code from above
  balanceAmountPaise,   // remaining payment
  "John Doe",           // who picked up
  staffUserId,
  supabase
);
```

### Workflow 3: Handle Issues (Pauses, Closures)

```typescript
import {
  checkBranchPause,
  checkEmergencyClosure,
  pauseBranch,
  scheduleEmergencyClosure,
  createFollowUpTask
} from '@/lib/preorder';

// Before accepting bookings, check these:
try {
  await checkBranchPause(branchId, supabase);
} catch (e: any) {
  if (e.code === 'BRANCH_PAUSED') {
    return Response.json(
      { error: `Branch paused: ${e.message}` },
      { status: 503 }
    );
  }
}

try {
  await checkEmergencyClosure(businessId, branchId, deliveryDate, supabase);
} catch (e: any) {
  if (e.code === 'BRANCH_CLOSED') {
    return Response.json(
      { error: `Closed on this date: ${e.message}` },
      { status: 400 }
    );
  }
}

// If staff shortage, pause the branch
await pauseBranch(
  branchId,
  'staff_shortage',
  'Morning staff unavailable due to emergency',
  480,              // 8 hours in minutes
  managerId,
  supabase
);

// Schedule holiday closure
await scheduleEmergencyClosure(
  businessId,
  new Date('2026-12-25'),
  'holiday',
  'Christmas closure',
  true,  // affects all branches
  [],
  managerId,
  supabase
);

// Escalate payment issues
await createFollowUpTask(
  preorderId,
  'payment_pending',
  'Payment overdue - 2 days',
  `Advance payment still pending. Customer not responding.`,
  managerId,
  'high',
  1, // due in 1 day
  supabase
);
```

---

## 🔍 Service Functions by Use Case

### "I need to..."

| Task | Function | File |
|------|----------|------|
| Accept a pre-order | `requestPreOrder()` | booking.ts |
| Calculate price with tax | `calculateTotalAmount()` | pricing.ts |
| Check lead time constraint | `validateLeadTime()` | validation.ts |
| Reserve slot capacity | `reserveCapacity()` | capacity.ts |
| Generate quote | `generateQuote()` | booking.ts |
| Process payment | `confirmPreOrder()` | booking.ts |
| Start preparation | `startPreparation()` | booking.ts |
| Mark ready for pickup | `markReady()` | booking.ts |
| Verify pickup | `completePickup()` | booking.ts |
| Check capacity | `getAvailableCapacity()` | capacity.ts |
| Calculate refund | `calculateRefund()` | pricing.ts |
| Pause branch | `pauseBranch()` | exceptions.ts |
| Get utilization report | `getCapacityUtilization()` | capacity.ts |

---

## 🗄️ Database Query Examples

### Get all pending quotes
```sql
SELECT p.*, pq.* 
FROM preorders p
LEFT JOIN preorder_quotes pq ON p.id = pq.preorder_id
WHERE p.status = 'quoted'
  AND p.branch_id = 'branch-uuid'
ORDER BY p.created_at DESC;
```

### Get capacity utilization for week
```sql
SELECT 
  capacity_date,
  ROUND(100.0 * (booked_units + reserved_units) / capacity_units) as utilization,
  capacity_units - booked_units - reserved_units as available
FROM production_capacity
WHERE branch_id = 'branch-uuid'
  AND capacity_date >= CURRENT_DATE
  AND capacity_date < CURRENT_DATE + INTERVAL '7 days'
ORDER BY capacity_date;
```

### Get customer's past orders
```sql
SELECT p.*, COUNT(pi.id) as item_count
FROM preorders p
LEFT JOIN preorder_items pi ON p.id = pi.preorder_id
WHERE p.customer_id = 'user-uuid'
  AND p.status = 'collected'
GROUP BY p.id
ORDER BY p.delivery_date DESC;
```

### Payment audit trail
```sql
SELECT p.id, p.total_amount_paise, 
  SUM(pp.amount_paise) as total_paid
FROM preorders p
LEFT JOIN preorder_payments pp ON p.id = pp.preorder_id
WHERE pp.status = 'completed'
GROUP BY p.id;
```

---

## ⚙️ Configuration Checklist

Before going live, configure:

```typescript
// 1. Set branch capacity rules
await configureBranchCapacity(branchId, {
  branchId,
  minQuantity: 1,
  maxQuantity: 100,
  minLeadTimeDays: 5,
  maxAdvanceDays: 90,
  dailyCapacity: 50,
  advancePaymentRule: 'PERCENTAGE_50',
  advancePaymentPaise: 0,
}, supabase);

// 2. Set daily capacity for upcoming dates
for (let i = 1; i <= 30; i++) {
  const date = new Date();
  date.setDate(date.getDate() + i);
  
  await setDailyCapacity(
    branchId,
    date.toISOString().split('T')[0],
    50, // 50 items per day
    supabase
  );
}

// 3. Enable pre-order on variants
await supabase
  .from('variants')
  .update({
    is_preorder_enabled: true,
    min_lead_time_days: 5,
    max_advance_days: 90,
    min_quantity: 1,
    max_quantity: 100,
  })
  .eq('category_id', 'cakes')
  .eq('is_active', true);

// 4. Schedule hold cleanup (runs periodically)
// Add to your background job system:
setInterval(async () => {
  const count = await expireOldHolds(supabase);
  console.log(`Expired ${count} holds`);
}, 60 * 60 * 1000); // Every hour
```

---

## 🧪 Testing

### Manual Testing in Browser
```javascript
// Open browser console and test:

const supabase = window.supabaseClient;

// Get available capacity
const { data: capacity } = await supabase
  .from('production_capacity')
  .select('*')
  .eq('branch_id', 'your-branch-id')
  .gte('capacity_date', '2026-12-24')
  .order('capacity_date');

console.table(capacity);
```

### Unit Test Template
```typescript
// tests/preorder.test.ts
import { describe, it, expect } from 'vitest';
import { calculateTotalAmount, applyAdvancePaymentRule } from '@/lib/preorder';

describe('Pricing', () => {
  it('should calculate total with 10% discount', () => {
    const pricing = calculateTotalAmount(
      [{ quantity: 1, unitPrice: 50000, customization: 0 }],
      [{ type: 'percentage', value: 10 }],
      5 // 5% tax
    );

    expect(pricing.discountPaise).toBe(5000);
    expect(pricing.baseAmountPaise).toBe(50000);
    expect(pricing.finalAmountPaise).toBe(47250); // 50000 - 5000 + 2250 tax
  });

  it('should apply 50% advance payment rule', () => {
    const result = applyAdvancePaymentRule(
      { baseAmountPaise: 100000, discountPaise: 0, taxPaise: 5000, finalAmountPaise: 105000 },
      'PERCENTAGE_50'
    );

    expect(result.advanceDuePaise).toBe(52500); // 50%
    expect(result.balanceDuePaise).toBe(52500);
  });
});
```

---

## 🚨 Common Errors & Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| `BRANCH_PAUSED` | Branch temporarily closed | Show wait time to customer |
| `BRANCH_CLOSED` | Emergency closure on date | Suggest alternative dates |
| `LEAD_TIME_VIOLATION` | Too soon (< 5 days) | Increase delivery date |
| `CAPACITY_EXCEEDED` | Slot full | Show alternative dates |
| `RLS violation` | User can't see data | Check permissions, branch assignment |
| `Operation key duplicate` | Payment retry | Check payment ledger |

---

## 📊 Monitoring

### Key Metrics to Track
```sql
-- Daily revenue
SELECT 
  DATE(delivery_date) as date,
  COUNT(*) as orders,
  SUM(total_amount_paise) / 100.0 as revenue
FROM preorders
WHERE status = 'collected'
GROUP BY DATE(delivery_date)
ORDER BY date DESC;

-- Average time to complete
SELECT 
  AVG(EXTRACT(EPOCH FROM (collected_at - created_at))) / 3600 as avg_hours
FROM preorders
WHERE status = 'collected';

-- Cancel rate
SELECT 
  ROUND(100.0 * COUNT(CASE WHEN status = 'cancelled' THEN 1 END) / COUNT(*)) as cancel_pct
FROM preorders
WHERE created_at >= CURRENT_DATE - INTERVAL '7 days';
```

---

## 🔗 Architecture Diagram

```
Customer App (React)
       │
       ├─ POST /api/preorder/request
       │  └─ validatePreBooking → requestPreOrder → 24-hour hold
       │
       ├─ GET /api/preorder/:id
       │  └─ Fetch booking + quote
       │
       ├─ POST /api/preorder/:id/confirm
       │  └─ confirmPreOrder → move to booked
       │
       └─ GET /api/preorder/:id/pass-code
          └─ markReady → generate QR code

Staff Dashboard (React)
       │
       ├─ GET /api/staff/preorder/assigned
       │  └─ Fetch tasks assigned to this staff
       │
       ├─ PUT /api/staff/preorder/:id/ready
       │  └─ markReady → pass code
       │
       └─ PUT /api/staff/preorder/:id/collect
          └─ completePickup → verify QR + balance payment

Admin Dashboard (React)
       │
       ├─ POST /api/admin/preorder/:id/quote
       │  └─ generateQuote → update pricing
       │
       ├─ GET /api/admin/preorder/list
       │  └─ All bookings, filters
       │
       └─ PUT /api/admin/branch/:id/pause
          └─ pauseBranch → notification to customers
```

---

## 📚 More Resources

- **PHASE_1A_IMPLEMENTATION.md** → Full technical details
- **DATABASE_SCHEMA.md** → Table specs and relationships
- **MIGRATION_GUIDE.md** → Deployment instructions
- **PREORDER_ROADMAP.md** → Full 9-week plan
- **IMPLEMENTATION_CHECKLIST.md** → Week-by-week tasks

---

**Ready?** Start building Phase 1B (API endpoints) and let the users book! 🚀

*Last Updated: 24 Dec 2026 | Phase: 1A Complete*
