# Capacity Management System - Quick Start Guide

## 🎯 What's Built (5 Files)

| Component | File | Purpose |
|-----------|------|---------|
| **Database** | `supabase/migrations/20261224002000_branch_capacity_limits.sql` | Tables, functions, triggers, indexes |
| **API - Check** | `src/app/api/preorders/check-capacity/route.ts` | Checks if date/type has available slots |
| **API - Admin** | `src/app/api/admin/capacity/route.ts` | Manage & view capacity limits |
| **Admin UI** | `src/app/admin/capacity-settings/page.tsx` | Dashboard to set/edit limits |
| **Utilities** | `src/lib/capacity/client.ts` | Helper functions for frontend |

---

## 🚀 To Use This System

### Step 1: Apply the Database Migration
```bash
cd "/Users/vinodbandaru/Documents/Lastminute 2"
# If using Supabase CLI:
supabase migration up

# OR manually run the SQL in your database:
psql -h your-host -U postgres -d your-db -f supabase/migrations/20261224002000_branch_capacity_limits.sql
```

### Step 2: Seed Initial Capacity Limits
```sql
INSERT INTO branch_capacity_limits 
(branch_id, order_type, capacity_per_day, start_date, end_date, created_by_user_id, status)
SELECT 
  b.id,
  t.type,
  t.capacity,
  CURRENT_DATE,
  NULL,
  (SELECT id FROM auth.users LIMIT 1), -- Use actual owner ID
  'active'
FROM branches b
CROSS JOIN (
  VALUES 
    ('scheduled'::VARCHAR, 100),
    ('cake'::VARCHAR, 50),
    ('bulk'::VARCHAR, 30),
    ('box'::VARCHAR, 150)
) t(type, capacity);
```

### Step 3: Access Admin Dashboard
```
http://localhost:3000/admin/capacity-settings
```
- Select branch
- See today's usage
- Add/edit capacity limits
- View history

### Step 4: Integrate in Preorder Flow (Optional)
In `src/app/preorder-flow.tsx`, add capacity checking:
```typescript
import { checkCapacity, mapBookingTypeToOrderType } from "@/lib/capacity/client";

// When user selects a date:
const checkAvailability = async (date: string) => {
  const capacity = await checkCapacity({
    branchId: formData.branchId,
    orderType: mapBookingTypeToOrderType(formData.type),
    pickupDate: date,
  });
  
  if (!capacity.available) {
    alert(capacity.reason);
    // Suggest next available date
  }
};
```

---

## 📊 API Examples

### Check if Date is Available
```bash
curl -X POST http://localhost:3000/api/preorders/check-capacity \
  -H "Content-Type: application/json" \
  -d '{
    "branchId": "550e8400-e29b-41d4-a716-446655440000",
    "orderType": "cake",
    "pickupDate": "2026-12-25"
  }'
```

**Response (Booked):**
```json
{
  "available": false,
  "capacityPerDay": 50,
  "ordersPlaced": 50,
  "availableSlots": 0,
  "reason": "Fully booked",
  "nextAvailableDate": "2026-12-26"
}
```

**Response (Available):**
```json
{
  "available": true,
  "capacityPerDay": 50,
  "ordersPlaced": 12,
  "availableSlots": 38,
  "reason": "Available"
}
```

### View Current Capacity (Admin)
```bash
curl http://localhost:3000/api/admin/capacity?branchId=<uuid> \
  -H "Authorization: Bearer <token>"
```

### Update Capacity Limits (Admin)
```bash
curl -X PUT http://localhost:3000/api/admin/capacity \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "branchId": "550e8400-e29b-41d4-a716-446655440000",
    "orderType": "cake",
    "capacityPerDay": 60,
    "startDate": "2026-12-24",
    "endDate": null,
    "status": "active"
  }'
```

---

## 🔍 How It Works

```
User selects pickup date
         ↓
checkCapacity() API called
         ↓
Database queries:
  - Find capacity_limit for (branch, type, date)
  - Count orders already placed that day
         ↓
Compare: ordersPlaced vs capacityPerDay
         ↓
If available: return true + available_slots
If NOT: search next 30 days + return next_available_date
```

**Auto-increment on New Order:**
When a preorder is created, trigger automatically:
1. Maps booking_type to order_type
2. Increments preorder_daily_count for that date/type
3. Logs to capacity_audit_log

---

## 🛡️ Security Features

✅ **Authorization:** Only business owners can modify their branch capacity  
✅ **Audit Trail:** All changes logged with user ID, timestamps, old/new values  
✅ **Validation:** Positive capacity, valid dates, unique limits per branch+type+date  
✅ **Error Handling:** Proper HTTP status codes + detailed error messages  

---

## 📈 Performance

- **Lookup Time:** O(log n) via composite index on (branch_id, order_type, start_date)
- **Daily Count:** O(1) UPSERT with conflict handling
- **Trigger:** Minimal overhead on preorder insert
- **View:** Materialized at query time, lightweight

---

## 📋 Test Checklist

After applying the migration:

- [ ] Database tables created successfully
- [ ] Can view capacity limits in admin dashboard
- [ ] Can edit capacity and see changes persist
- [ ] Check-capacity API returns correct availability
- [ ] Next available date finder works (try fully booked date)
- [ ] Only branch owner can edit their capacity
- [ ] Audit log records all changes
- [ ] Trigger auto-increments when new preorder is created
- [ ] Fully booked dates are marked in preorder flow

---

## 📞 Support

If capacity is not being checked:
1. Verify migration was applied: `SELECT * FROM branch_capacity_limits;`
2. Check capacity limits exist: `SELECT * FROM branch_capacity_limits WHERE branch_id = '<your-branch-id>';`
3. Verify function works: `SELECT check_capacity_available('<branch-id>'::uuid, '2026-12-25'::date, 'cake'::varchar);`
4. Check API logs for errors

---

**Status:** ✅ Ready to deploy  
**Last Updated:** 24 Dec 2026
