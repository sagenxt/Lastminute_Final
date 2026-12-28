# LastMinute App - Manual Testing Checklist

**Test Date**: _____________  
**Tester**: _____________  
**Environment**: Development/Staging/Production  
**Build Version**: _____________  

---

## 1. USER AUTHENTICATION & REGISTRATION

### 1.1 Phone Login Flow
- [ ] Homepage displays login option
- [ ] Click "Login with Phone"
- [ ] Enter valid Indian phone number (10 digits)
- [ ] Click "Send OTP"
  - [ ] OTP notification received via WhatsApp/SMS
  - [ ] Loading indicator shown while sending
- [ ] Enter OTP in input field
- [ ] Click "Verify"
  - [ ] User authenticated successfully
  - [ ] Redirected to home/dashboard
  - [ ] User info displayed in nav/header

### 1.2 New User Registration
- [ ] New user enters phone number
- [ ] No validation errors for valid format
- [ ] OTP sent successfully
- [ ] OTP verification completes
- [ ] User redirected to complete profile
  - [ ] [ ] Name field present
  - [ ] [ ] Email field present
  - [ ] [ ] Address fields present
  - [ ] [ ] Save profile button works
- [ ] User profile saved and accessible

### 1.3 Password Reset
- [ ] Click "Forgot Password" link
- [ ] Enter phone number
- [ ] Receive reset OTP
- [ ] Enter OTP and new password
- [ ] Password changed successfully
- [ ] Can login with new password

### 1.4 Session Management
- [ ] User remains logged in after page refresh
- [ ] User remains logged in after closing browser tab (24-48hrs)
- [ ] Logout clears session
- [ ] Cannot access protected pages without login
- [ ] 404 on invalid auth tokens

**Issues Found**: ___________________________
**Screenshots**: 📸

---

## 2. PRODUCT BROWSING & CATALOG

### 2.1 Homepage Display
- [ ] Homepage loads without errors
- [ ] Banner/Hero section displays
- [ ] Product catalog visible
- [ ] Product categories shown (if applicable)
- [ ] Recommended cakes section displays
- [ ] Special offers/deals section visible

### 2.2 Product Listing
- [ ] All cakes display correctly
- [ ] Product images load properly
- [ ] Product name visible
- [ ] Product description visible
- [ ] Product price visible
- [ ] Product rating visible (if applicable)
- [ ] Stock status shown
  - [ ] In stock items indicated
  - [ ] Out of stock items disabled
  - [ ] Low stock warnings shown

### 2.3 Product Filtering
- [ ] Filter by category works
- [ ] Filter by price range works
- [ ] Filter by rating works
- [ ] Filter by availability works
- [ ] Multiple filters can be applied together
- [ ] "Clear Filters" button resets all filters
- [ ] Filter count shows correct number

### 2.4 Product Search
- [ ] Search bar present and focused easily
- [ ] Type product name and results appear
- [ ] Search suggestions appear as typing
- [ ] Search with partial name works
- [ ] Search with special characters handled
- [ ] No results message shown for empty search
- [ ] Search is case-insensitive

### 2.5 Sorting
- [ ] Sort by price (low to high) works
- [ ] Sort by price (high to low) works
- [ ] Sort by newest works
- [ ] Sort by popularity works
- [ ] Sort by rating works

**Issues Found**: ___________________________

---

## 3. PRODUCT DETAILS PAGE

### 3.1 Product Information
- [ ] Product name and description displayed
- [ ] High-quality images visible
- [ ] Image zoom functionality works
- [ ] Multiple images can be viewed
- [ ] Price displayed clearly
- [ ] Discount/original price shown (if applicable)
- [ ] Stock status shown
- [ ] Delivery information shown
- [ ] Ratings/reviews displayed

### 3.2 Customization Options
- [ ] Size selection available
- [ ] Flavor selection available
- [ ] Design customization (if applicable)
- [ ] Special requests text area present
- [ ] Quantity selector working (1-100)
- [ ] Quantity updates price dynamically

### 3.3 Product Actions
- [ ] "Add to Cart" button clickable
- [ ] "Pre-Order" button available (for custom orders)
- [ ] "Save for Later" / Wishlist works
- [ ] Share product functionality
- [ ] Related products suggested

**Issues Found**: ___________________________

---

## 4. SHOPPING CART

### 4.1 Add to Cart
- [ ] Click "Add to Cart"
  - [ ] Item added to cart
  - [ ] Toast notification shown
  - [ ] Cart count incremented in header
- [ ] Can add multiple different products
- [ ] Can add same product multiple times
- [ ] Quantity increments correctly
- [ ] Price calculation correct

### 4.2 Cart Display
- [ ] Cart icon shows number of items
- [ ] Click cart icon opens cart panel
- [ ] All items listed in cart
- [ ] Product images visible
- [ ] Product names visible
- [ ] Unit prices visible
- [ ] Quantities visible
- [ ] Individual line totals correct
- [ ] Cart subtotal correct
- [ ] Taxes calculated (if applicable)
- [ ] Delivery charges shown
- [ ] Grand total correct

### 4.3 Cart Modifications
- [ ] Increase quantity with + button
- [ ] Decrease quantity with - button
- [ ] Price updates dynamically
- [ ] Totals recalculate automatically
- [ ] Remove item from cart
  - [ ] Item removed
  - [ ] Totals updated
  - [ ] Cart count decremented

### 4.4 Cart Persistence
- [ ] Cart items persist after refresh
- [ ] Cart items persist after closing browser
- [ ] Cart items sync across tabs
- [ ] Empty cart message shown when no items

**Issues Found**: ___________________________

---

## 5. PRE-ORDER (CUSTOM CAKES)

### 5.1 Pre-Order Initiation
- [ ] "Pre-Order" button accessible
- [ ] Click opens pre-order form
- [ ] Form displays all required fields
- [ ] Required fields marked clearly

### 5.2 Pre-Order Form
- [ ] Product selection (which cake)
- [ ] Size/serving selection
- [ ] Flavor selection
- [ ] Design reference upload
  - [ ] [ ] Multiple formats accepted (JPG, PNG, PDF)
  - [ ] [ ] File size validation works
  - [ ] [ ] Preview of uploaded image shown
- [ ] Special requests text area
- [ ] Delivery date selector
  - [ ] [ ] Calendar picker available
  - [ ] [ ] Past dates disabled
  - [ ] [ ] Only available slots shown
  - [ ] [ ] Lead time requirements enforced
- [ ] Delivery location selection
  - [ ] [ ] Branches listed with addresses
  - [ ] [ ] Only open branches available
  - [ ] [ ] Address maps shown (optional)

### 5.3 Quote Generation
- [ ] Quote auto-generated after selections
- [ ] Quote shows base price
- [ ] Quote shows customization charges
- [ ] Quote shows delivery charges
- [ ] Quote shows total
- [ ] Quote can be downloaded/shared
- [ ] Price updates dynamically with changes

### 5.4 Pre-Order Booking
- [ ] "Confirm Booking" button available
- [ ] Click opens confirmation
- [ ] Review all details correct
- [ ] Terms & conditions checkbox
- [ ] Contact information confirmed
- [ ] Click "Confirm" creates order
  - [ ] [ ] Confirmation page shown
  - [ ] [ ] Order ID generated
  - [ ] [ ] Email confirmation sent
  - [ ] [ ] WhatsApp notification sent

### 5.5 Pre-Order Tracking
- [ ] User can view order status
- [ ] Status shows current stage (quote, confirmed, preparing, ready)
- [ ] Timeline shows dates for each stage
- [ ] Notifications sent on status changes
- [ ] Can cancel order (if applicable)
- [ ] Can reschedule order (if applicable)

**Issues Found**: ___________________________

---

## 6. CHECKOUT & PAYMENT

### 6.1 Checkout Initiation
- [ ] "Proceed to Checkout" button visible in cart
- [ ] Click loads checkout page
- [ ] Progress indicator shows checkout stages

### 6.2 Delivery Information
- [ ] Pickup location selection required
- [ ] Show all available branches
- [ ] Branch details (address, hours) shown
- [ ] Branch can be changed
- [ ] Delivery type selection
  - [ ] [ ] "Pickup" option available
  - [ ] [ ] "Delivery" option available (if Phase 2)
- [ ] Pickup date selection
  - [ ] [ ] Calendar picker available
  - [ ] [ ] Only future dates available
  - [ ] [ ] Past dates disabled
  - [ ] [ ] Only available dates shown
- [ ] Pickup time selection
  - [ ] [ ] Time slots displayed
  - [ ] [ ] Only available slots shown
  - [ ] [ ] Lead time requirement enforced
  - [ ] [ ] Cannot select past times

### 6.3 Order Summary
- [ ] Items listed with correct quantities
- [ ] Prices calculated correctly
- [ ] Subtotal shown
- [ ] Taxes shown (if applicable)
- [ ] Delivery charges shown
- [ ] Any discounts applied
- [ ] Grand total correct

### 6.4 Contact Information
- [ ] Name field pre-filled
- [ ] Phone number pre-filled
- [ ] Email field present
- [ ] Can edit any field
- [ ] Special instructions text area
- [ ] Contact details validated before payment

### 6.5 Payment Method Selection
- [ ] "Proceed to Payment" button available
- [ ] Multiple payment methods shown
  - [ ] [ ] Razorpay/Card payment
  - [ ] [ ] UPI payment
  - [ ] [ ] Other options (if applicable)
- [ ] Can select payment method
- [ ] Payment method can be changed

### 6.6 Payment Processing (Razorpay)
- [ ] Click "Pay Now"
- [ ] Razorpay payment gateway opens
- [ ] Payment options displayed
- [ ] Enter payment details
  - [ ] [ ] Card number, expiry, CVV
  - [ ] [ ] Or select saved card
  - [ ] [ ] Or UPI option
- [ ] Click "Pay"
- [ ] OTP or 3D-Secure verification (if required)
  - [ ] [ ] Verification page shown
  - [ ] [ ] OTP received
  - [ ] [ ] Enter OTP and confirm
- [ ] Payment processed
  - [ ] [ ] No error message
  - [ ] [ ] Transaction ID shown
  - [ ] [ ] "Payment Successful" message

### 6.7 Order Confirmation
- [ ] Confirmation page displayed
- [ ] Order ID shown and can be copied
- [ ] Order details summary shown
- [ ] Estimated pickup time shown
- [ ] Confirmation email sent
- [ ] WhatsApp message sent
- [ ] "Track Order" button available
- [ ] "Continue Shopping" option available

**Issues Found**: ___________________________

---

## 7. ORDER TRACKING & HISTORY

### 7.1 Order History
- [ ] User can access "My Orders" section
- [ ] All past orders listed
- [ ] Latest orders shown first
- [ ] Order ID visible for each
- [ ] Order date visible
- [ ] Order status visible
- [ ] Order total visible
- [ ] Can click order for details

### 7.2 Order Details
- [ ] Order ID, date, time shown
- [ ] Items in order listed
- [ ] Quantities shown
- [ ] Prices shown
- [ ] Order total shown
- [ ] Payment method shown
- [ ] Pickup location shown
- [ ] Scheduled pickup time shown

### 7.3 Order Status Tracking
- [ ] Current status displayed clearly
- [ ] Status timeline shown
  - [ ] [ ] Order Confirmed
  - [ ] [ ] In Preparation
  - [ ] [ ] Ready for Pickup
  - [ ] [ ] Completed
- [ ] Each status has timestamp
- [ ] Next steps highlighted
- [ ] Estimated time for next stage
- [ ] Live updates when status changes

### 7.4 Order Actions
- [ ] Can cancel order (if not started)
  - [ ] [ ] "Cancel Order" button visible
  - [ ] [ ] Confirmation popup shown
  - [ ] [ ] Cancel processed successfully
  - [ ] [ ] Refund initiated (if paid)
- [ ] Can reschedule pickup (if allowed)
  - [ ] [ ] "Reschedule" button visible
  - [ ] [ ] New date/time selector shown
  - [ ] [ ] Only future slots available
  - [ ] [ ] Change saved successfully
- [ ] Can contact seller about order
- [ ] Can request custom modifications

**Issues Found**: ___________________________

---

## 8. ADMIN DASHBOARD

### 8.1 Admin Login
- [ ] Admin login page accessible at `/admin`
- [ ] Admin phone login works
- [ ] Can logout from dashboard

### 8.2 Dashboard Overview
- [ ] Dashboard main page loads
- [ ] Welcome message shown
- [ ] Key metrics displayed
  - [ ] [ ] Total orders (today, week, month)
  - [ ] [ ] Revenue (today, week, month)
  - [ ] [ ] Active orders
  - [ ] [ ] Pending pickups
- [ ] Recent orders listed
- [ ] Quick action buttons visible

### 8.3 Branch Management ⚠️ MISSING
- [ ] "Branches" section in admin menu
- [ ] List of all branches shown
- [ ] Can add new branch
  - [ ] [ ] Branch name input
  - [ ] [ ] Address input
  - [ ] [ ] Location map/coordinates
  - [ ] [ ] Contact phone
  - [ ] [ ] Email
  - [ ] [ ] Operating hours
  - [ ] [ ] Save branch button
- [ ] Can edit existing branch
- [ ] Can view branch details
- [ ] Can delete branch (with confirmation)
- [ ] Can activate/deactivate branch

### 8.4 Staff Management ⚠️ MISSING
- [ ] "Staff" section in admin menu
- [ ] List of all staff members shown
- [ ] Can add new staff
  - [ ] [ ] Staff name input
  - [ ] [ ] Phone number input
  - [ ] [ ] Email input
  - [ ] [ ] Role selection (Admin, Manager, Staff)
  - [ ] [ ] Branch assignment
  - [ ] [ ] Send invite/activation email
- [ ] Can edit staff details
- [ ] Can deactivate staff
- [ ] Can view staff performance/stats

### 8.5 Owner Management
- [ ] Can add business owner
- [ ] Can assign branches to owner
- [ ] Can view owner details
- [ ] Can edit owner info

### 8.6 Order Management
- [ ] "Orders" section shows all orders
- [ ] Filter by status (confirmed, preparing, ready, completed, cancelled)
- [ ] Filter by date range
- [ ] Filter by branch
- [ ] Sort by newest first
- [ ] Click order to view details
  - [ ] [ ] Order ID, date, items shown
  - [ ] [ ] Customer contact info shown
  - [ ] [ ] Pickup details shown
  - [ ] [ ] Payment status shown
- [ ] Can update order status
  - [ ] [ ] "Start Preparation" button
  - [ ] [ ] "Mark as Ready" button
  - [ ] [ ] "Complete Pickup" button
  - [ ] [ ] "Cancel Order" button (with reason)
- [ ] Admin notes can be added
- [ ] Can resend notifications to customer
- [ ] Can view order history

### 8.7 Product Management
- [ ] "Products" or "Catalog" section present
- [ ] List all available cakes/products
- [ ] Can add new product
  - [ ] [ ] Product name
  - [ ] [ ] Description
  - [ ] [ ] Category selection
  - [ ] [ ] Base price
  - [ ] [ ] Variants (sizes, flavors)
  - [ ] [ ] Images upload (multiple)
  - [ ] [ ] Save product
- [ ] Can edit product
- [ ] Can view product details
- [ ] Can activate/deactivate product
- [ ] Can delete product
- [ ] Can manage stock levels

### 8.8 Reports & Analytics
- [ ] Sales reports available
- [ ] Order trends shown
- [ ] Revenue analytics
- [ ] Popular products shown
- [ ] Peak order times displayed
- [ ] Customer analytics (if applicable)
- [ ] Can export reports (CSV/PDF)

**Issues Found**: ___________________________

---

## 9. STAFF INTERFACE

### 9.1 Staff Login
- [ ] Staff login accessible
- [ ] Phone login works
- [ ] Shows only assigned branch

### 9.2 Staff Dashboard
- [ ] Shows today's orders
- [ ] Filter by status
  - [ ] [ ] Confirmed
  - [ ] [ ] In Progress
  - [ ] [ ] Ready
- [ ] Can mark order as "In Progress"
- [ ] Can mark order as "Ready"
- [ ] Can upload order/item photos
- [ ] Can add notes/updates

### 9.3 Order Fulfillment
- [ ] Staff sees order details
- [ ] Can view:
  - [ ] [ ] Customer name & phone
  - [ ] [ ] Order details & items
  - [ ] [ ] Special instructions
  - [ ] [ ] Pickup time
- [ ] Can upload progress photos
- [ ] Can mark items as completed
- [ ] Can notify customer when ready
- [ ] Can verify pickup verification

**Issues Found**: ___________________________

---

## 10. NOTIFICATIONS

### 10.1 WhatsApp Notifications
- [ ] Receive WhatsApp on new order
  - [ ] [ ] Message received on registered number
  - [ ] [ ] Contains order ID
  - [ ] [ ] Contains pickup details
  - [ ] [ ] Contains link to track order
- [ ] Receive WhatsApp when order ready
- [ ] Receive WhatsApp on delivery/completion
- [ ] Receive WhatsApp on cancellation
- [ ] Can click WhatsApp links to track

### 10.2 Email Notifications
- [ ] Receive email on order confirmation
- [ ] Receive email when order ready
- [ ] Receive email on status changes
- [ ] Email contains relevant order details
- [ ] Email links work correctly
- [ ] Can unsubscribe from emails (optional)

### 10.3 In-App Notifications
- [ ] Notifications appear in-app
- [ ] Toast messages shown for actions
- [ ] Notification center accessible
- [ ] Can mark notifications as read
- [ ] Can clear notifications

**Issues Found**: ___________________________

---

## 11. RESPONSIVE DESIGN & MOBILE

### 11.1 Mobile (iPhone 375px width)
- [ ] All text readable on small screen
- [ ] Touch targets large enough (> 44x44px)
- [ ] No horizontal scrolling
- [ ] Images scale properly
- [ ] Buttons responsive to touch
- [ ] Forms easy to fill on mobile
- [ ] Navigation hamburger menu works
- [ ] All features accessible on mobile

### 11.2 Tablet (iPad 768px width)
- [ ] Layout optimized for tablet
- [ ] All features accessible
- [ ] Text readable without zoom
- [ ] Images display properly

### 11.3 Desktop (1920px width)
- [ ] All features visible
- [ ] Layout not cramped
- [ ] Hover states work
- [ ] Keyboard navigation works

**Issues Found**: ___________________________

---

## 12. PERFORMANCE & LOAD

### 12.1 Page Load Times
- [ ] Homepage loads in < 3 seconds
- [ ] Product pages load in < 2 seconds
- [ ] Admin pages load in < 3 seconds
- [ ] API responses within 2 seconds
- [ ] Images load quickly
- [ ] No excessive loading spinners

### 12.2 Memory & Resources
- [ ] App runs smoothly on slow devices
- [ ] No significant lag during interactions
- [ ] No excessive memory usage
- [ ] Browser dev tools show < 100MB memory
- [ ] Network tab shows reasonable requests

### 12.3 Offline Behavior
- [ ] App handles offline gracefully
- [ ] Offline message shown when needed
- [ ] Cached data displayed (if applicable)
- [ ] Can retry failed requests

**Issues Found**: ___________________________

---

## 13. SECURITY

### 13.1 Authentication Security
- [ ] Cannot access protected pages without login
- [ ] Cannot access other user's data
- [ ] Session tokens not visible in localStorage (if using secure storage)
- [ ] Cannot manually edit user IDs in URLs

### 13.2 Data Security
- [ ] Sensitive data (payment, phone) not visible in network tab
- [ ] No passwords visible in logs
- [ ] File uploads validated (types, size)

### 13.3 Payment Security
- [ ] Payment page is HTTPS
- [ ] Credit card info not stored locally
- [ ] Uses third-party payment gateway
- [ ] No test/dummy mode active

**Issues Found**: ___________________________

---

## 14. EDGE CASES & ERROR HANDLING

### 14.1 Network Errors
- [ ] Show error message on API failure
- [ ] Provide "Retry" button
- [ ] Can recover without refreshing page
- [ ] Timeout handled gracefully

### 14.2 Validation Errors
- [ ] Empty field validation
  - [ ] [ ] Required field error shown
  - [ ] [ ] Error message is clear
  - [ ] [ ] Field highlighted
- [ ] Invalid phone number format
  - [ ] [ ] Error shown immediately
  - [ ] [ ] Cannot submit with invalid format
- [ ] Invalid email format
  - [ ] [ ] Error shown immediately
- [ ] Text length validation
  - [ ] [ ] Cannot exceed max length
  - [ ] [ ] Cannot submit if below min

### 14.3 Concurrent Operations
- [ ] Cannot double-click and place two orders
- [ ] Cannot rapid-click buttons multiple times
- [ ] Payment cannot be submitted twice
- [ ] Loading state prevents interaction

### 14.4 Data Boundaries
- [ ] Very large product catalog loads
- [ ] Pagination works (if implemented)
- [ ] Can search with special characters
- [ ] Unicode characters handled
- [ ] Very long product names handled

### 14.5 Business Logic
- [ ] Cannot order after branch closes
- [ ] Cannot order with delivery time < lead time
- [ ] Cannot order out-of-stock items
- [ ] Cannot place order with zero items
- [ ] Quantity limits enforced

**Issues Found**: ___________________________

---

## 15. SIGN-OUT & SESSION CLEANUP

### 15.1 Logout
- [ ] Logout button visible and functional
- [ ] Click logout clears session
- [ ] Redirected to login page
- [ ] Cannot access protected pages after logout
- [ ] Browser back button doesn't expose data
- [ ] All local storage cleared (or only relevant data)

### 15.2 Session Timeout
- [ ] Session expires after configured time
- [ ] Warning shown before timeout
- [ ] Cannot continue after timeout
- [ ] Redirected to login

**Issues Found**: ___________________________

---

## Summary

**Total Test Cases**: ____ / 150+  
**Passed**: ____  
**Failed**: ____  
**Pass Rate**: ____%  

### Critical Issues Found
1. ________________________
2. ________________________
3. ________________________

### High Priority Issues
1. ________________________
2. ________________________

### Medium Priority Issues
1. ________________________
2. ________________________

### Low Priority Issues
1. ________________________
2. ________________________

### Not Tested (Limitations)
- ________________________
- ________________________

**Tester Signature**: ___________________________  
**Date**: ___________________________  

**Recommended Actions**:
1. 
2. 
3. 

**Ready for Production**: ☐ YES ☐ NO ☐ WITH FIXES

