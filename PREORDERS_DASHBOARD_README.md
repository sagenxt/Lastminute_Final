# Bakery Manager Pre-Orders Dashboard

## Overview
Complete dashboard system for reviewing and managing pre-order quotations for custom cakes, bulk orders, and other bakery items.

## Components Built

### 1. Dashboard Page
**Location:** `/src/app/admin/preorders/page.tsx`

Features:
- Main view showing all pre-orders grouped by status
- 5 status tabs with order counts:
  - Pending Quotation (yellow)
  - Awaiting Payment (orange)
  - Confirmed (blue)
  - Ready for Pickup (green)
  - Completed (gray)
- Order cards displaying:
  - Customer name and contact
  - Order type badge
  - Pickup date
  - Total amount & advance due/paid
  - Item breakdown
  - Customer notes
  - Action buttons: Review Quotation, View Details
- Branch-scoped access (managers only see their branch orders)
- Real-time counts per status tab
- Empty state messaging

### 2. Quotation Review Modal
**Location:** `/src/components/admin/QuotationModal.tsx`

Features:
- Opens when manager clicks "Review Quotation"
- Displays complete order details
- Pricing form with editable fields:
  - Final Price
  - Advance Due
  - Balance Due (calculated)
- Special handling for custom cakes:
  - Shows design reference image
  - Displays customization notes
- Special handling for bulk orders:
  - Shows quantity breakdown
  - Recommends volume discounts (10% @ 50+ items, 15% @ 100+ items)
- Three action buttons:
  - **Approve** - Auto-calculates final price, moves to awaiting_payment
  - **Revise** - Requests customer revision with suggested pricing
  - **Reject** - Rejects with mandatory reason field
- Error handling and loading states
- Confirmation dialogs for each action

### 3. API Endpoints
**Location:** `/src/app/api/admin/preorders/`

#### GET /api/admin/preorders
- Lists pre-orders by status and branch
- Query params: `status`, `branch_id`
- Branch-scoped access control
- Authentication required (admin/manager role)

#### POST /api/admin/preorders/{id}/approve
- Approves quotation with final price
- Sets status to "awaiting_payment"
- Required fields: `final_price`, `advance_due` (in paise)
- Logs approval event in preorder_events table
- Returns: success message with preorderId

#### POST /api/admin/preorders/{id}/revise
- Sends revision request back to customer
- Keeps status as "pending_quotation"
- Sets `revision_requested: true` flag
- Accepts: `final_price`, `advance_due`, `message`
- Logs revision event

#### POST /api/admin/preorders/{id}/reject
- Rejects quotation with mandatory reason
- Sets status to "rejected"
- Required field: `reason`
- Logs rejection event
- Prevents duplicate rejections

### 4. Admin Authentication
- Automatic role verification (admin/manager only)
- Branch-scoped data access
- Redirect to home for unauthorized users
- All endpoints validate user role and branch

### 5. Status Tracking & Audit
- Preorder statuses supported:
  - `pending_quotation` - Awaiting manager approval
  - `awaiting_payment` - Quote approved, payment pending
  - `confirmed` - Payment received
  - `ready_for_pickup` - Order prepared
  - `completed` - Order collected
  - `rejected` - Manager rejected

- Audit trail: All manager actions logged to `preorder_events` table with:
  - User ID
  - Previous/new status
  - Action details (prices, reasons)
  - Timestamp

## Integration Points

### Admin Navigation
- Link added to admin sidebar: "Pre-Orders"
- Quick action link added to admin dashboard: "Manage Pre-Orders"

### Database Tables Used
- `preorders` - Main order records
- `preorder_events` - Audit log
- `users` - For role/branch verification

### Status Flow
```
pending_quotation → awaiting_payment → confirmed → ready_for_pickup → completed
                  ↘ rejected
                  ↘ pending_quotation (after revision)
```

## Technical Details

### Security
- Server-side authentication on all endpoints
- Branch isolation (users only see their branch's pre-orders)
- Role-based access control (admin/manager required)
- SQL injection prevention via Supabase ORM

### Performance
- Efficient batch counting for status tabs
- Minimal database queries per page load
- Lazy loading of modal details
- Real-time status updates on action completion

### UI/UX
- Responsive design (mobile-friendly)
- Clear visual hierarchy
- Status-specific action buttons
- Form validation and error messages
- Loading states on all async operations
- Smooth transitions and hover effects

## Usage

1. **Access Dashboard**
   - Navigate to `/admin/preorders`
   - Only visible to admin/manager users

2. **Review Quotation**
   - Click "Review Quotation" button on any pending quotation
   - Adjust final price and advance amount if needed
   - Choose action: Approve, Revise, or Reject

3. **Approve Order**
   - Set final price and advance due
   - Click "Confirm Approval"
   - Order moves to awaiting_payment status
   - Audit logged

4. **Request Revision**
   - Set suggested prices
   - Click "Send Revision Request"
   - Customer notified to resubmit with updated details

5. **Reject Order**
   - Provide rejection reason
   - Click "Confirm Rejection"
   - Order marked as rejected
   - Audit logged

## Future Enhancements

- WhatsApp notifications to customers
- Payment collection workflow
- Staff assignment for order preparation
- Automated email quotes
- Bulk operations (approve/reject multiple)
- Advanced filters and search
- Export to PDF/Excel
- Performance metrics dashboard

## Files Modified

- `src/app/admin/layout.tsx` - Added preorders navigation link
- `src/app/admin/page.tsx` - Added preorders quick action card

## Files Created

- `src/app/admin/preorders/page.tsx` - Main dashboard
- `src/components/admin/QuotationModal.tsx` - Modal component
- `src/app/api/admin/preorders/route.ts` - List endpoint
- `src/app/api/admin/preorders/[id]/approve/route.ts` - Approve endpoint
- `src/app/api/admin/preorders/[id]/revise/route.ts` - Revise endpoint
- `src/app/api/admin/preorders/[id]/reject/route.ts` - Reject endpoint
