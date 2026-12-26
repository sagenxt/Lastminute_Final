# 🚀 MASTER BUILD PLAN - PHASE 1 COMPLETION

**Date:** 24 Dec 2026 | **Status:** READY TO EXECUTE  
**Timeline:** 6-8 hours | **Launch:** Tomorrow morning (25 Dec 2026)

---

## 📋 FINAL REQUIREMENTS LOCKED

### ✅ CAKE GALLERY
- 50 placeholder cake designs
- Fixed pricing: ₹/kg (not design-dependent)
- Filters: All | Birthday | Anniversary | Eggless
- Browse → Select → Customize flow

### ✅ SNACK BOX BUILDER
- 4-step wizard (guests → filter → edit → review)
- Pre-made templates ONLY (no "build from scratch")
- **NO budget limit** (customer responsible for cost)
- Live price calculation per box

### ✅ BULK ORDER TIERS
- 25-49 items: 5% discount
- 50-99 items: 8% discount
- 100+ items: 10% discount
- **Admin can adjust** tiers later
- Show "Quote pending" until manager approves

### ✅ OPERATIONAL FEATURES
- Out-of-stock handling: Staff calls customer with alternatives
- Quotation SLA: 2 hours (9 AM - 9 PM)
- Walk-in orders: Phone + name only (no email)
- Capacity tracking: Already live (prevents overbooking)
- Bakery dashboard: Already live (approve/reject quotations)
- WhatsApp notifications: Already live (order updates)

---

## 🏗️ BUILD BREAKDOWN

### TRACK 1: CAKE GALLERY (3-4 hours)
**What:** Complete cake design browsing experience

**Files to Create:**
1. Database migration (100 lines) - 50 cake designs
2. GET /api/designs endpoint (50 lines)
3. CakeGallery component (300 lines)
4. Modify preorder-flow.tsx (50 line changes)

### TRACK 2: SNACK BOX BUILDER (2-3 hours)
**What:** 4-step interactive wizard

**Files to Create:**
1. SnackBoxBuilder component (400 lines)
2. Modify preorder-flow.tsx (40 line changes)

### TRACK 3: BULK ORDER TIERS (1-2 hours)
**What:** Show discount tiers visually

**Files to Create:**
1. BulkOrderForm component (250 lines)
2. Modify approval API (20 line changes)

---

## ⏱️ EXECUTION TIMELINE

```
START: 7:40 AM

Track 1 (Gallery):      7:40 - 10:40 AM (3 hours) [PARALLEL]
Track 2 (Box Builder):  7:40 - 9:40 AM (2 hours)  [PARALLEL]
Track 3 (Bulk Tiers):   7:40 - 9:00 AM (1.5 hrs)  [PARALLEL]

MERGE & TEST:           10:40 - 11:00 AM (20 mins)
READY TO LAUNCH:        11:00 AM
```

---

## ✅ ACCEPTANCE CRITERIA

### CAKE GALLERY
- [ ] Browse 50 designs with 4 filters
- [ ] Click design → Customization form
- [ ] "Change design" link works
- [ ] Mobile responsive

### SNACK BOX BUILDER
- [ ] Step 1: Guest count
- [ ] Step 2: Filter items
- [ ] Step 3: Edit box contents
- [ ] Step 4: Confirm total

### BULK ORDER TIERS
- [ ] Highlight current tier
- [ ] Calculate discount correctly
- [ ] "Quote pending" badge
- [ ] Manager can override

### INTEGRATION
- [ ] Capacity check works ✓
- [ ] Dashboard shows details ✓
- [ ] WhatsApp sends messages ✓
- [ ] Payment calculation correct ✓

---

## 🎯 DELIVERABLE

**By Tomorrow (25 Dec 2026):**
✅ Cake gallery + filters  
✅ Snack box builder (4-step)  
✅ Bulk order tiers + discounts  
✅ All integrated with existing systems  
✅ Ready for customer launch  

---

**Ready to build? 🚀**
