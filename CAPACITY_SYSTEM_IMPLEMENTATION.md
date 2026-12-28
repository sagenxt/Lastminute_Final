# Capacity Management System Implementation Report
**Status:** ✅ COMPLETE - Initial Build  
**Date:** 24 Dec 2026  
**Time:** ~15 minutes

## Overview
Comprehensive capacity management system built for LastMinute pre-order feature. System tracks daily order counts per branch per order type and prevents overbooking.

---

## 1. DATABASE MIGRATION ✅
**File:** `supabase/migrations/20261224002000_branch_capacity_limits.sql`

### Tables Created:
- **branch_capacity_limits** - Defines max orders per day per type per branch
  - Supports all 4 order types: scheduled, cake, bulk, box
  - Date range support with start_date/end_date
  - Status tracking (active/suspended/archived)
  - Audit trail via created_by_user_id

- **preorder_daily_count** - Real-time order tracking
  - Tracks orders placed on each pickup date
  - Per order type per branch
  - Auto-updated via trigger

- **capacity_audit_log** - Compliance & change tracking
  - Logs all capacity limit changes
  - Stores old/new values in JSONB
  - User attribution for changes

### Views & Functions:
- **capacity_availability** VIEW - Quick capacity status check
- **check_capacity_available()** FUNCTION - Core capacity logic
- **increment_daily_order_count()** FUNCTION - Updates daily count
- **create_daily_count_trigger()** TRIGGER - Auto-increment on preorder insert

### Indexes (Performance):
- Branch lookup: `idx_capacity_lookup` on (branch_id, order_type, start_date)
- Daily tracking: `idx_daily_capacity_check` on (branch_id, order_date, order_type)
- Audit queries: `idx_audit_created`, `idx_audit_branch`

---

## 2. API ENDPOINTS ✅

### A. Check Capacity Endpoint
**File:** `src/app/api/preorders/check-capacity/route.ts`

```
POST /api/preorders/check-capacity
```

**Request:**
```json
{
  "branchId": "uuid",
  "orderType": "scheduled|cake|bulk|box",
  "pickupDate": "2026-12-25"
}
```

**Response:**
```json
{
  "available": true,
  "capacityPerDay": 50,
  "ordersPlaced": 12,
  "availableSlots": 38,
  "reason": "Available",
  "nextAvailableDate": null
}
```

**Features:**
- Validates branch_id and order_type
- Prevents past date selection
- Returns next available date if fully booked
- Searches up to 30 days ahead for availability

### B. Admin Capacity Management Endpoint
**File:** `src/app/api/admin/capacity/route.ts`

```
PUT /api/admin/capacity
GET /api/admin/capacity?branchId=<uuid>
```

**PUT Request (Update Capacity):**
```json
{
  "branchId": "uuid",
  "orderType": "cake",
  "capacityPerDay": 50,
  "startDate": "2026-12-24",
  "endDate": null,
  "status": "active"
}
```

**GET Response (Fetch Current):**
```json
[
  {
    "id": "uuid",
    "order_type": "cake",
    "capacity_per_day": 50,
    "start_date": "2026-12-24",
    "end_date": null,
    "status": "active",
    "ordersPlacedToday": 12,
    "availableToday": 38
  }
]
```

**Features:**
- Authorization: Only branch owners can update
- Automatic audit logging
- Fetches today's usage in one call
- Validation: capacity_per_day > 0, date ranges valid

---

## 3. ADMIN UI ✅
**File:** `src/app/admin/capacity-settings/page.tsx`

### Features:
- **Branch Selection** - Dropdown to pick branch
- **Today's Capacity Status** - Live usage per order type
  - Shows: X slots remaining / total capacity
  - Color coding: Green (low), Yellow (medium), Orange (high), Red (full)
  - Current orders placed count
  
- **Add/Edit Form** - Right-side panel
  - Order type selector
  - Capacity input (validated > 0)
  - Start/End date pickers
  - Status selector
  - Instant save with feedback

- **Capacity Table** - Full history view
  - All configured limits
  - Valid date ranges
  - Status badges
  - Edit action for each limit

---

## 4. INTEGRATION UTILITIES ✅
**File:** `src/lib/capacity/client.ts`

**Exports:**
- `checkCapacity()` - Async function to check availability
- `mapBookingTypeToOrderType()` - Convert UI type to DB type

---

## INTEGRATION POINTS (Ready to Implement)

### In preorder-flow.tsx:
1. Import `checkCapacity` from `src/lib/capacity/client`
2. On date input change:
   ```typescript
   const capacity = await checkCapacity({
     branchId: formData.branchId,
     orderType: mapBookingTypeToOrderType(formData.type),
     pickupDate: selectedDate,
   });
   
   if (!capacity.available) {
     showError(capacity.reason);
     if (capacity.nextAvailableDate) {
       suggestDate(capacity.nextAvailableDate);
     }
   }
   ```

3. Date picker enhancement:
   - Disable fully booked dates
   - Show "Fully Booked" label on unavailable dates
   - Show "X slots remaining" on available dates

4. Review page update:
   - Display available slots info
   - Show if near capacity (high occupancy)

---

## NEXT STEPS (If Continuing)

1. **Apply Migration**
   ```bash
   supabase migration up
   ```

2. **Seed Initial Capacity Limits**
   ```sql
   INSERT INTO branch_capacity_limits 
   (branch_id, order_type, capacity_per_day, status)
   VALUES 
   -- Example: Uppal branch
   ('branch-uuid', 'scheduled', 100, 'active'),
   ('branch-uuid', 'cake', 50, 'active'),
   ('branch-uuid', 'bulk', 30, 'active'),
   ('branch-uuid', 'box', 150, 'active');
   ```

3. **Integrate in preorder-flow.tsx**
   - Hook capacity checks to date selection
   - Add visual indicators for booked dates

4. **Testing Checklist**
   - [ ] Capacity check API returns correct availability
   - [ ] Next available date finder works
   - [ ] Admin UI loads limits and today's usage
   - [ ] Capacity updates audit trail
   - [ ] Only owners can modify
   - [ ] Trigger auto-increments on preorder insert

---

## TECHNICAL DETAILS

### Database Performance:
- Composite index on `(branch_id, order_type, start_date)` = O(log n) lookups
- Unique constraint prevents duplicate capacity configs
- Check functions use indexed lookups only

### Authorization:
- PUT endpoint verifies user owns business
- Returns 403 if unauthorized
- Audit log tracks all changes

### Error Handling:
- Invalid dates rejected with 400
- Missing configs return helpful error messages
- Next available date returned when fully booked
- RPC function errors logged server-side

---

## FILES CREATED

1. ✅ `supabase/migrations/20261224002000_branch_capacity_limits.sql` - Database schema
2. ✅ `src/app/api/preorders/check-capacity/route.ts` - Capacity check endpoint
3. ✅ `src/app/api/admin/capacity/route.ts` - Admin capacity management
4. ✅ `src/app/admin/capacity-settings/page.tsx` - Admin UI dashboard
5. ✅ `src/lib/capacity/client.ts` - Client-side utilities

---

## CAPACITY CALCULATION LOGIC

```
IF branch has capacity_limit for (branch, order_type, date):
  current_count = SELECT orders_placed FROM preorder_daily_count 
                  WHERE (branch, order_type, date)
  available_slots = capacity_limit.capacity_per_day - current_count
  
  IF available_slots > 0:
    RETURN { available: true, availableSlots }
  ELSE:
    RETURN { available: false, reason: "Fully booked" }
    SEARCH next 30 days for available slot
    RETURN nextAvailableDate if found
ELSE:
  RETURN { available: false, reason: "No configuration" }
```

---

**Status:** Ready for Supabase migration and integration with preorder flow  
**Estimated Integration Time:** 20-30 minutes  
**Security Review:** ✅ Authorization checks in place  
**Performance:** ✅ Indexed queries, O(1) trigger, minimal overhead
