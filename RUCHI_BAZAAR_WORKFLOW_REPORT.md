# RUCHI BAZAAR — ORDER LIFECYCLE & WORKFLOW AUDIT REPORT
**Scope:** Complete End-to-End Order Lifecycle, Financial Flow, State Machine Transitions, Real-Time Dispatch  
**Target Applications:** Customer Storefront, Merchant Partner Panel, Delivery Fleet Portal, SuperAdmin Dashboard, Backend API  
**Overall Workflow Score:** **56 / 100**

---

## 1. Executive Summary
Tracing an order from customer initiation through restaurant preparation, delivery fleet dispatch, final delivery, and financial settlement revealed multiple structural discrepancies between intended business logic and actual technical implementation.

While the financial calculation engine (`services/finance.service.js`) cleanly computes 2% commission, GST tax liability, and distance-tiered delivery fees, the **operational orchestration breaks down at critical handoff points**:
1. Automatic rider dispatch is never called.
2. Orders require manual assignment by administrators or merchants.
3. Delivery completion occurs without customer OTP verification.
4. Earnings records are prematurely created during initial order placement rather than upon completed delivery.
5. In-memory dispatch sessions are wiped on server restart, stranding orders in `ASSIGNING`.

---

## 2. Order Lifecycle Workflow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant FE as Customer Web (ruchi)
    participant API as Backend (ruchi-backend)
    participant DB as MySQL (ruchi_bazaar)
    participant WS as Socket.io Server
    actor M as Merchant Partner (admin)
    actor R as Delivery Rider (delivery)
    actor A as SuperAdmin (mainadmin)

    %% Step 1: Order Placement
    C->>FE: Select items, enter address & checkout
    FE->>API: POST /api/orders (items, restaurantId, address, price)
    Note over API: VULNERABILITY: Backend uses client item.price!
    API->>DB: Check restaurant open & approved
    API->>DB: Insert Order (status: "pending", deliveryStatus: "NOT_ASSIGNED")
    API->>DB: Insert OrderItems
    API->>DB: Insert Payment (status: "pending")
    API->>DB: Insert Earning (status: "accrued") [PREMATURE]
    API->>WS: Emit newOrder to restaurant & admin
    API-->>FE: 201 Created (Order Details)

    %% Step 2: Merchant Acceptance
    WS->>M: Sound alert: New Order Received
    M->>API: PUT /api/orders/:id/status (status: "confirmed")
    API->>DB: Update order.status = "confirmed"
    API->>WS: Emit orderStatusUpdated
    WS-->>C: Order Confirmed notification

    %% Step 3: Preparation
    M->>API: PUT /api/orders/:id/status (status: "preparing")
    API->>DB: Update order.status = "preparing"
    API->>WS: Emit orderStatusUpdated

    %% Step 4: Ready & Delivery Assignment (FLAW POINT)
    M->>API: PUT /api/orders/:id/status (status: "READY_FOR_PICKUP")
    Note over API: FLAW: startDeliveryAssignment() is NOT called!
    Note over A,M: Requires manual assignment via PUT /api/orders/:id/assign

    A->>API: PUT /api/orders/:id/assign (deliveryPartnerId: riderId)
    API->>DB: Update order.deliveryPartnerId, deliveryStatus: "ASSIGNED"
    API->>WS: Emit deliveryAssignmentRequest to rider

    %% Step 5: Rider Actions
    R->>API: PUT /api/orders/:id/pick
    API->>DB: Update deliveryStatus: "PICKED", pickedAt: now()
    API->>WS: Emit orderStatusUpdated
    WS-->>C: Rider picked up order

    R->>API: PUT /api/orders/:id/start
    API->>DB: Update deliveryStatus: "ON_THE_WAY", status: "OUT_FOR_DELIVERY"
    API->>WS: Emit orderStatusUpdated
    WS-->>C: Order Out for Delivery

    R->>API: PUT /api/orders/:id/location (lat, lng)
    API->>WS: Emit deliveryLocationUpdated
    WS-->>C: Live map updates

    %% Step 6: Delivery Completion
    R->>API: PUT /api/orders/:id/deliver
    Note over API,R: FLAW: No OTP verification required from Customer!
    API->>DB: Update deliveryStatus: "DELIVERED", status: "delivered", deliveredAt: now()
    API->>DB: Update rider totalDeliveries += 1, isAvailable: true
    API->>WS: Emit orderStatusUpdated
    WS-->>C: Order Delivered!

    %% Step 7: Settlement & Payout
    M->>API: POST /api/payouts/request (amount, bankDetails)
    A->>API: PATCH /api/payouts/:id/confirm (utrNumber, paymentReceipt)
    API->>DB: Update payout.status = "processed", earning.status = "settled"
```

---

## 3. Workflow Failure Points & Audit Analysis

### WF-001: Premature Earning Ledger Accrual on Order Creation
- **Observed Behavior:**
  When `createOrder` runs in `controllers/order.controller.js` (line 451):
  ```javascript
  calculateAndCreateEarning(order).catch(() => {});
  ```
  An `Earning` record is written to the database with `status: "accrued"` while the order is still **`pending`**.
- **Business Risk:**
  If an order is abandoned, rejected by the merchant, or never delivered, an accrual record exists in the financial ledger. While cancellation attempts to reverse it, any unhandled cancellation path leaves phantom earnings visible on the merchant's financial dashboard.
- **Recommended Workflow:**
  Earnings records should only transition to `accrued` upon confirmed delivery (`status === ORDER_STATUS.DELIVERED`). During order transit, earnings should be maintained only as an estimated projection on the Order snapshot.

---

### WF-002: Dead Code in Automated Rider Dispatch Engine
- **Observed Behavior:**
  `services/deliveryAssignment.service.js` contains a sophisticated geographic dispatch algorithm:
  1. Calculates distance from restaurant to all online riders.
  2. Ranks riders by proximity.
  3. Dispatches order with 30-second timeout.
  4. Automatically cascades to next closest rider upon rejection or timeout.
  **However, `startDeliveryAssignment` is never called by the order placement or order preparation endpoints.**
- **Business Impact:**
  The entire automated fleet management system is non-operational in production. Orders remain in `deliveryStatus = "NOT_ASSIGNED"` until an administrator manually navigates to the SuperAdmin console and selects a specific rider from a dropdown.
- **Recommended Workflow:**
  Trigger `startDeliveryAssignment(order.id)` inside `updateOrderStatus` as soon as the merchant clicks "Order Confirmed" or "Preparing", ensuring a rider is dispatched before food preparation completes.

---

### WF-003: Delivery Completion Without OTP Authentication
- **Observed Behavior:**
  `delivery.controller.js` lines 359–382:
  ```javascript
  exports.completeDelivery = (req, res) => updateOrderStatus(req, res, "DELIVERED", { deliveredAt: new Date() });
  ```
  The endpoint requires no input payload. The rider simply clicks "Complete Delivery", and the server immediately marks the order delivered.
- **Business Impact:**
  Riders can falsely mark orders as delivered without reaching the customer address to claim the ₹15–₹25 delivery fee, leading to disputes, customer refunds, and platform losses.
- **Recommended Workflow:**
  1. Upon order placement, backend generates a secure 4-digit numeric OTP stored in `order.deliveryOtp`.
  2. The OTP is displayed on the customer's order tracking screen.
  3. The rider must request the OTP from the customer and submit `{ otp: "1234" }` to `PUT /api/orders/:id/deliver`.
  4. The backend verifies `order.deliveryOtp === req.body.otp` before marking the order delivered.

---

### WF-004: In-Memory Dispatch State Loss During Server Reboots
- **Observed Behavior:**
  In `services/deliveryAssignment.service.js`:
  ```javascript
  const sessions = new Map();
  ```
  Active candidate queues, current candidate indexes, and 30-second timers are stored in a JavaScript `Map` inside the Node process.
- **Business Impact:**
  If the Node server restarts (or if PM2 restarts a worker) while an order is in `deliveryStatus: "ASSIGNING"`, the in-memory session and timeout timer are permanently lost. The order remains frozen in `ASSIGNING` forever, and no further riders are ever notified.
- **Recommended Workflow:**
  Store dispatch sessions and expiry timestamps in Redis or query database orders with `deliveryStatus = 'ASSIGNING' AND assignmentExpiresAt < NOW()` via a lightweight background job (e.g. running every 10 seconds).

---

### WF-005: Order Cancellation Race Conditions & Missing Reversal Transactions
- **Observed Behavior:**
  In `order.controller.js` line 712:
  ```javascript
  if (status === ORDER_STATUS.CANCELLED) {
    reverseOrCancelEarning(order.id, "Order cancelled").catch(() => {});
    Payment.update({ status: "refunded", failureReason: "Order cancelled" }, { where: { orderId: order.id } }).catch(() => {});
    updates.paymentStatus = "failed";
  }
  ```
  The earning reversal and payment update are fired as unawaited background promises with empty `.catch(() => {})` blocks outside of a database transaction.
- **Business Impact:**
  If the database connection drops or a lock timeout occurs during reversal, the order is updated to `CANCELLED`, but the financial ledger fails to reverse the commission and earnings, creating a silent accounting discrepancy.
- **Recommended Workflow:**
  Execute order status cancellation, payment refund status update, and earning ledger reversal inside a single atomic `sequelize.transaction()`.
