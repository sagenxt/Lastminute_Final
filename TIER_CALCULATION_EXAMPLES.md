# Bulk Order Discount Tier - Calculation Examples

## Tier Structure
```
25-49 units   → 5% discount
50-99 units   → 8% discount
100+ units    → 10% discount
```

## Example 1: Small Bulk Order (5% Discount)

**Items Selected:**
- Veg Puff: 15 units × ₹25 = ₹375
- Samosa: 20 units × ₹20 = ₹400

**Calculations:**
- Total Items: 35 units ✓ (Qualifies for 5% tier)
- Subtotal: ₹775
- Discount (5%): ₹38.75 → **₹38** (rounded down)
- **Final Total: ₹737**
- Advance Payment (40%): **₹294.80** → **₹294**

**Tier Display:**
```
[5% 25-49] ← ACTIVE (green, highlighted)
[8% 50-99]
[10% 100+]
```

---

## Example 2: Medium Bulk Order (8% Discount)

**Items Selected:**
- Paneer Puff: 30 units × ₹30 = ₹900
- Pastry: 25 units × ₹55 = ₹1,375
- Samosa: 20 units × ₹20 = ₹400

**Calculations:**
- Total Items: 75 units ✓ (Qualifies for 8% tier)
- Subtotal: ₹2,675
- Discount (8%): ₹214 → **₹214**
- **Final Total: ₹2,461**
- Advance Payment (40%): **₹984.40** → **₹984**

**Tier Display:**
```
[5% 25-49]
[8% 50-99] ← ACTIVE (green, highlighted)
[10% 100+]
```

---

## Example 3: Large Bulk Order (10% Discount)

**Items Selected:**
- Cake: 50 units × ₹400 = ₹20,000
- Burger: 60 units × ₹70 = ₹4,200
- Veg Puff: 20 units × ₹25 = ₹500

**Calculations:**
- Total Items: 130 units ✓ (Qualifies for 10% tier)
- Subtotal: ₹24,700
- Discount (10%): ₹2,470 → **₹2,470**
- **Final Total: ₹22,230**
- Advance Payment (40%): **₹8,892** → **₹8,892**

**Tier Display:**
```
[5% 25-49]
[8% 50-99]
[10% 100+] ← ACTIVE (green, highlighted)
```

---

## Example 4: Below Minimum (No Discount)

**Items Selected:**
- Veg Puff: 20 units × ₹25 = ₹500

**Calculations:**
- Total Items: 20 units ✗ (Does NOT qualify, needs 25+)
- Subtotal: ₹500
- Discount: 0% → **₹0**
- **Final Total: ₹500**
- Advance Payment (40%): **₹200**

**Tier Display:**
```
[5% 25-49]
[8% 50-99]
[10% 100+]

Message: "⚠ Add 5 more items to unlock 5% discount"
```

---

## Manager Override Examples

### Scenario 1: Loyalty Customer Override

**Initial Order:**
- Total Items: 50 units
- Subtotal: ₹2,000
- Calculated Tier: 8% discount
- Discount Amount: ₹160
- **Initial Total: ₹1,840**

**Manager Override:**
- Override to: 12% (loyalty customer)
- New Discount Amount: ₹240
- **Override Total: ₹1,760**
- Savings: ₹80 additional

**Audit Log Entry:**
```
"Quotation approved. Amount: ₹1,760, Advance: ₹704, 
Discount Tier: 8%, Discount Override: 12% 
(Reason: Loyalty customer), WhatsApp sent"
```

---

### Scenario 2: Bulk Purchase Incentive

**Initial Order:**
- Total Items: 100 units
- Subtotal: ₹5,000
- Calculated Tier: 10% discount
- Discount Amount: ₹500
- **Initial Total: ₹4,500**

**Manager Override:**
- Override to: 15% (mega bulk incentive)
- New Discount Amount: ₹750
- **Override Total: ₹4,250**
- Savings: ₹250 additional

**Audit Log Entry:**
```
"Quotation approved. Amount: ₹4,250, Advance: ₹1,700, 
Discount Tier: 10%, Discount Override: 15% 
(Reason: Mega bulk purchase incentive), WhatsApp sent"
```

---

## Mobile UI Rendering

### Tier Indicator on Mobile

```
┌─────────────────────────┐
│   DISCOUNT TIERS        │
├─────────────────────────┤
│ ┌─────────────────────┐ │
│ │  5%                 │ │
│ │ 25-49 units         │ │
│ └─────────────────────┘ │
│ ┌─────────────────────┐ │
│ │  8%                 │ │ ← ACTIVE
│ │ 50-99 units         │ │   (green fill)
│ └─────────────────────┘ │
│ ┌─────────────────────┐ │
│ │  10%                │ │
│ │ 100+ units          │ │
│ └─────────────────────┘ │
│                         │
│ ✓ You qualify for 8%    │
│   discount (75 units)   │
└─────────────────────────┘
```

### Price Section on Mobile

```
┌─────────────────────────┐
│  Subtotal:    ₹2,675    │
│  Discount (8%): -₹214   │ ← GREEN
│  ─────────────────────  │
│  Total:       ₹2,461    │ ← LARGE, BOLD
│                         │
│  📝 Quote Pending       │
│     Approval            │
└─────────────────────────┘
```

---

## Validation Examples

### Valid Submission
✅ At least 1 item with quantity > 0
```
Veg Puff: 25 units
Samosa: 10 units
→ Total: 35 units, Total: ₹775, Discount: 5%
→ Button: "Continue to Review" (enabled)
```

### Invalid Submission
❌ No items selected
```
Veg Puff: 0 units
Paneer Puff: 0 units
Samosa: 0 units
(all items at 0)
→ Button: "Continue to Review" (disabled, grayed out)
→ Error: "Please select at least 1 item with quantity > 0"
```

---

## Advance Payment Calculations

| Order Total | Advance Payment | Balance |
|-------------|-----------------|---------|
| ₹737 (5% discount) | ₹294.80 → **₹294** | ₹443 |
| ₹2,461 (8% discount) | ₹984.40 → **₹984** | ₹1,477 |
| ₹22,230 (10% discount) | ₹8,892 | ₹13,338 |
| ₹1,760 (12% override) | ₹704 | ₹1,056 |
| ₹4,250 (15% override) | ₹1,700 | ₹2,550 |

---

## Real-time Calculation Demo

As user types quantities in the form:

**0 items:**
- Message: "📦 Add items to see your discount tier"
- Subtotal: ₹0
- Total: ₹0

**12 items:**
- Message: "⚠ Add 13 more items to unlock 5% discount"
- Subtotal: ₹500
- Total: ₹500

**25 items:**
- Tier: 5% ✓
- Subtotal: ₹900
- Discount: ₹45
- Total: ₹855

**50 items:**
- Tier: 8% ✓
- Subtotal: ₹1,800
- Discount: ₹144
- Total: ₹1,656

**100 items:**
- Tier: 10% ✓
- Subtotal: ₹3,600
- Discount: ₹360
- Total: ₹3,240

---

**All calculations shown in real-time as user changes quantities!**
