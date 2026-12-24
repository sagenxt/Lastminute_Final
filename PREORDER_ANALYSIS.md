# Pre-Order Feature - Analysis & Implementation Plan

## Current Status
✅ Backend APIs exist: `/src/lib/preorder/` contains full implementation
❌ Customer UI is missing: No pre-order option visible to customers

## What Exists
The backend has complete pre-order functionality:
- Order booking system
- Capacity management
- Payment handling
- Delivery scheduling
- Exception handling

## What's Missing
The customer-facing interface to:
1. Browse pre-order items
2. Create a pre-order
3. Track pre-order status
4. Make advance payments

## Implementation Needed

### 1. Add "Pre-Order" Tab to Customer Navigation
In `/src/app/page.tsx`, add a new tab in the customer store-nav

### 2. Create Pre-Order Interface
- Browse items available for pre-order
- View minimum/maximum quantities
- Select delivery date
- Make payment
- Confirm order

### 3. Add Pre-Order Management in Orders View
- Show pre-orders separately from regular orders
- Display payment status
- Show delivery date
- Allow payment completion

## Why It's Not Visible Currently
Looking at `/src/app/page.tsx` line 908-928, the customer navigation only includes:
- Menu
- Cakes
- Hot Deals
- Orders

The pre-order view/state is not wired into the UI.

## Next Steps
1. Add "Pre-Orders" tab to customer navigation
2. Create pre-order browsing interface
3. Integrate pre-order creation flow
4. Add pre-order status tracking

**This is a planned feature that needs UI implementation.**
