# Pre-Order Module: Database Migrations Guide

**Phase 1 • Week 1 • Database Schema Implementation**

## ✅ All 7 Migrations Created Successfully

### Migration Files (in deployment order)

| # | Filename | Purpose | Tables | Lines |
|---|----------|---------|--------|-------|
| 7 | `20261224000700_preorder_bookings.sql` | Core booking schema | 3 | 155 |
| 8 | `20261224000800_preorder_planning.sql` | Capacity management | 3 | 111 |
| 9 | `20261224000900_preorder_commercial.sql` | Payments & quotations | 3 | 164 |
| 10 | `20261224001000_preorder_content.sql` | Designs & media | 2 | 131 |
| 11 | `20261224001100_preorder_operations.sql` | Staff tasks & feedback | 4 | 194 |
| 12 | `20261224001200_preorder_operations_extended.sql` | Pauses, closures, notifications | 5 | 200 |
| 13 | `20261224001300_preorder_extend_existing.sql` | Extend existing tables | 0 (ALTER) | 67 |

**Total: 1,022 SQL lines | 20 new tables | 7 ALTER statements**

---

## 📋 Table Summary

### Core Booking (Migration 007)
- `preorders` - Main booking record
- `preorder_items` - Line items (custom cake, design)
- `preorder_events` - Status change audit trail

### Capacity Management (Migration 008)
- `branch_capacity_rules` - Config (min qty, lead time, etc.)
- `production_capacity` - Daily capacity per branch
- `slot_holds` - Reserve slot while customer confirms

### Commercial (Migration 009)
- `preorder_quotes` - Quote workflow with variants
- `preorder_payments` - Payment ledger (append-only)
- `preorder_refunds` - Refund requests & processing

### Content (Migration 010)
- `cake_designs` - Admin-managed design gallery
- `media_attachments` - Customer references & finished photos (90-day retention)

### Operations (Migration 011)
- `staff_assignments` - Task assignment tracking
- `pickup_verification` - Single-use QR codes
- `shift_handovers` - Cross-shift task handoff
- `customer_feedback` - 1-5 star ratings

### Operations Extended (Migration 012)
- `branch_pauses` - Temp pause (staff shortage, etc.)
- `emergency_closures` - Holiday/closure dates
- `follow_up_tasks` - Escalation queue
- `branch_closing_summary` - Daily reconciliation
- `in_app_notifications` - Real-time alerts

### Extensions (Migration 013)
- `variants` - Add: min_lead_time_days, max_advance_days, is_preorder_enabled
- `orders` - Add: related_preorder_id, preorder_slot_id
- `pickup_slots` - Add: preorder_capacity_available, preorder_capacity_booked

---

## 🚀 Deployment Instructions

### Local Development (Supabase Local)

```bash
cd "Documents/Lastminute 2"

# Start local Supabase (requires Docker)
supabase start

# Migrations run automatically on startup
# Verify by checking table count
supabase db list

# View schema
supabase db pull
```

### Production Deployment

```bash
# Link to production project
supabase projects list    # Find your project ref
supabase link --project-ref qcaslvslkutbqqxllrjl

# Deploy migrations
supabase db push

# Verify deployment
supabase db remote set  # Check remote status
```

---

## ✅ Key Features Implemented

### ✓ Row-Level Security (RLS)
Every table has RLS policies protecting data by business/branch/user role:
- **Customers**: See only their own bookings
- **Staff**: See bookings for their assigned branch(es)
- **Managers**: Can create branch pauses & assignments
- **Owners**: See all business bookings

### ✓ Financial Safety
- All amounts stored in **PAISE** (100 paise = ₹1) to avoid float precision
- **Append-only ledger** for payments & refunds (immutable)
- **Operation keys** prevent duplicate charges
- **Idempotent design** safe for retry logic

### ✓ Data Integrity
- **Unique constraints**: One quote per booking, one feedback per customer
- **Foreign keys** with CASCADE delete for cleanup
- **Status flow validation**: Enforced via application logic
- **Audit trail**: preorder_events logs all changes

### ✓ Performance
- **Strategic indexes** on status, dates, branch, user lookups
- **Composite indexes** for common WHERE + ORDER BY patterns
- **Partial indexes** for available slots only

### ✓ 90-Day Photo Retention
- `media_attachments.expires_at` auto-deletes after 90 days
- Scheduled job needed in Week 2 for cleanup

---

## 🔄 Business Rules Encoded

| Rule | Implementation |
|------|----------------|
| Lead time per item | `variants.min_lead_time_days` |
| Max advance booking | `variants.max_advance_days` |
| Advance payment rules | `preorder_quotes.advance_rule_type` + amount |
| Capacity hold (expires) | `slot_holds.expires_at` with TTL |
| Status flow | `preorder_events` audit + app validation |
| Photo retention | `media_attachments.expires_at` |
| Pickup verification | `pickup_verification.pass_code` + single-use check |
| Daily reconciliation | `branch_closing_summary` per day |

---

## ⚠️ Outstanding Configuration

Before going live, you must:

1. **Seed cake_designs** - Add 5-10 gallery designs via admin UI (Week 1)
2. **Configure capacity rules** - Set per branch (Week 2)
3. **Set variant lead times** - Assign to each cake/snack (Week 1)
4. **Schedule cleanup job** - Delete expired media after 90 days (Week 2)
5. **Configure notification templates** - Email/SMS text (Week 2)
6. **Set advance payment %** - Customize per branch (Week 2)

---

## 🔗 Related Documentation

- **PREORDER_ROADMAP.md** - Full 9-week plan
- **DATABASE_SCHEMA.md** - Detailed table specs
- **IMPLEMENTATION_CHECKLIST.md** - Week-by-week tasks

---

## 📞 Support

**Migration Status**: ✅ **COMPLETE** (7/7 files created)
**Next Phase**: Backend Service Layer (Week 2)
- Create TypeScript service files
- Implement business logic functions
- Write unit tests
- Build API endpoints

---

*Last updated: 24 Dec 2026*
*Phase: 1A • Week: 1 • Status: Database Schema Complete*
