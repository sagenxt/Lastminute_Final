# Testing Guide for Pre-Order Screens

## Quick Start
1. Ensure dev server is running: `npm run dev`
2. Open browser to http://localhost:3000
3. Navigate to pre-order flow (typically via a "Pre-Order" button on homepage)

## Screen-by-Screen Testing

### 1. HOME SCREEN (Type Selection)
**How to Test:**
- Look for the "What would you like?" title with 4 cards
- Verify cards are:
  - 📋 Scheduled Order
  - 🎂 Custom Cake
  - 📦 Bulk Order
  - 🎁 Snack Boxes
- Test hover effects (cards should lift and green border)
- Click each card to navigate to respective screen
- Verify "Close" button at bottom works

**Expected Behavior:**
- Cards have smooth hover animations
- Clicking a card navigates to that screen
- Mobile: Single column layout
- Desktop: 2x2 grid layout

### 2. CAKE GALLERY SCREEN
**How to Test:**
1. Click "Custom Cake" from home screen
2. **Gallery View:**
   - See category filters: All Designs, Birthday, Anniversary, Eggless
   - Click each filter to show/hide designs
   - Click any cake design card

3. **Customization View:**
   - Cake image displays on left
   - Customization form on right with:
     - Flavor dropdown (Chocolate, Vanilla, Strawberry, Carrot, Cheesecake)
     - Size buttons (1kg, 1.5kg, 2kg)
     - Filling dropdown
     - Topping dropdown
     - Special Requests textarea
   - Price updates in real-time as you change options
   - Design Summary box shows cake name and category
   - Click "Confirm Customization" to proceed

**Expected Behavior:**
- Price changes when you modify flavor, size, filling, or topping
- Responsive layout: stacked on mobile, 2-column on desktop
- Smooth navigation between gallery and customization views

### 3. SNACK BOX BUILDER SCREEN
**How to Test:**
1. Click "Snack Boxes" from home screen
2. **Step 1 - Set the Brief:**
   - Enter number of guests (1+)
   - Click "Next →"

3. **Step 2 - Filter Items:**
   - See category filter buttons: [All], [Veg], [Non-veg], [Eggless]
   - Toggle filters
   - Check/uncheck items
   - Click "Next →" after selecting items

4. **Step 3 - Edit Box Contents:**
   - See selected items listed
   - Use +/- buttons to adjust quantities
   - See real-time price calculation
   - Select packaging (Paper, Cardboard, Premium)
   - See updated grand total
   - Click "Next →"

5. **Step 4 - Review & Confirm:**
   - Review all details
   - See total amount
   - Click "Request pre-order"

**Expected Behavior:**
- Step indicator shows current progress
- Cannot proceed without required selections
- Price calculator updates in real-time
- Form validation shows helpful messages

### 4. BULK ORDER FORM SCREEN
**How to Test:**
1. Click "Bulk Order" from home screen
2. **Quantity Selection:**
   - Add quantities using +/- buttons or type directly
   - Observe discount tier highlighting:
     - 25-49 items: 5% discount (shows orange tier)
     - 50-99 items: 8% discount
     - 100+ items: 10% discount

3. **Pricing:**
   - See subtotal
   - When qualified for discount, see discount amount highlighted in green
   - See final total
   - See "Quote Pending Approval" message

4. **Validation:**
   - Try clicking Continue without items (should show error)
   - Add items to enable button
   - Click "Continue to Review"

**Expected Behavior:**
- Discount tier visual updates as you add items
- Price calculation is accurate
- Tier indicator glows green for active tier
- Form validates before submission

### 5. TRACKING SCREEN
**How to Test:**
1. This is typically accessed from order history after placing an order
2. Component includes demo data for testing

**Testing Demo Data:**
- OrderTracker is imported in preorder-flow.tsx
- Can be accessed via admin panel or order history
- Shows:
  - Order ID: ORD-2024-45823
  - Status timeline with animated current step
  - Pickup date/time
  - Store location and contact
  - Order items summary
  - Special notes section

**Expected Behavior:**
- Timeline shows 4 steps: Confirmed, In Preparation, Ready, Picked Up
- Current status highlighted in orange
- Completed statuses shown in green
- All details clearly displayed
- Contact Store button is clickable

## Responsive Testing

### Mobile (390px)
Test each screen at 390px width:
```bash
# In Chrome DevTools, set device to iPhone 12 (390x844)
```
- All cards stack vertically
- Forms are single column
- Buttons are full width
- Text is readable
- No horizontal scrolling

### Tablet (768px)
Test at 768px width:
- Forms may be 2-column where appropriate
- Smoother transitions from mobile to desktop

### Desktop (1920px)
Test at 1920px width:
- Full 2-column layouts where applicable
- Proper spacing and alignment
- No wasted space

## Browser Testing
✅ Test in:
- Chrome/Chromium
- Safari
- Firefox
- Mobile browsers (iOS Safari, Chrome Mobile)

## Functionality Checklist

### All Screens
- [ ] Navigation works between screens
- [ ] Back buttons work correctly
- [ ] Form validation works
- [ ] Styling consistent with existing code
- [ ] Responsive on mobile, tablet, desktop
- [ ] No console errors
- [ ] No TypeScript errors

### Cake Gallery
- [ ] Price calculator works (base + size + flavor + filling + topping)
- [ ] Customization options update price correctly
- [ ] Design preview shows selected cake
- [ ] Design summary updates
- [ ] Category filters work

### Snack Box Builder
- [ ] Step navigation works
- [ ] Item selection/deselection works
- [ ] Quantity controls work (min 0, max unlimited)
- [ ] Package price updates final total
- [ ] Price calculation is accurate

### Bulk Order Form
- [ ] Quantity input works (typing and +/- buttons)
- [ ] Discount tiers calculate correctly
- [ ] Price breakdown shows all components
- [ ] Form validates correctly
- [ ] Clear All button works

### Tracking Screen
- [ ] Timeline displays all 4 steps
- [ ] Current step highlighted
- [ ] All order details display
- [ ] Responsive layout works

## Performance Checklist
- [ ] No layout shifts during load
- [ ] Smooth animations (no stuttering)
- [ ] Fast interactions (no delay on clicks)
- [ ] Images load quickly
- [ ] No unused CSS loaded

## Accessibility Checklist
- [ ] Tab navigation works
- [ ] Labels associated with inputs
- [ ] Color not only indicator
- [ ] Sufficient contrast
- [ ] Touch targets are adequate (44px minimum)

## Notes
- All screens use CSS variables for theming
- Styling is CSS-in-JS with inline styles
- State management via React hooks
- No external UI libraries (using native elements)
- Build succeeds: `npm run build`
- Dev server runs: `npm run dev`
