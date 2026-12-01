# RUCHI BAZAAR — ORDER WORKFLOW AUDIT (ZEPTO COMPARISON)

**Target System:** End-to-End Multi-Portal Order Flow  
**Reference Benchmark:** Zepto 10-Minute Hyperlocal Fulfillment Pipeline  
**Audit Date:** November 28, 2026  
**Audit Standard:** Cross-Portal Consistency, State Machine Completeness, SLA Enforcement  
**Mode:** Code Execution Trace & Diagnostics  

---

## 1. Executive Summary

The life of a quick-commerce order spans 5 interconnected phases completed in strictly under 10 minutes:
`Order Placement (<30s) -> Store Picking & Packing (<180s) -> Dispatch Handover (<60s) -> Transit (<300s) -> Delivery Verification (<30s)`.

The audit traces the existing workflow across `ruchi`, `ruchi-backend`, `admin`, and `delivery`. The workflow is functional for standard food delivery but **completely broken in several automated handoffs required for quick commerce**.

### Order Workflow Readiness Score: 30 / 100

---

## 2. End-to-End Workflow Comparison

```mermaid
stateDiagram-v2
    [*] --> Placed: Customer Checkout
    Placed --> StockReserved: Zepto Quick-Commerce
    Placed --> UncheckedPlacement: Ruchi Bazaar (No Stock Check)
    
    UncheckedPlacement --> MerchantAcceptance: Kitchen Manual Accept
    StockReserved --> AutoPickingTicket: Dark Store Picking Terminal (<60s)
    
    AutoPickingTicket --> ItemsScanned: Barcode Verification
    ItemsScanned --> BagSealed: QR Seal Applied
    
    MerchantAcceptance --> KitchenCooking: Status = PREPARING
    KitchenCooking --> ReadyForPickup: Manual Button Click
    
    BagSealed --> NearestRiderAssigned: Predictive Auto-Dispatch (<60s)
    ReadyForPickup --> StuckNotAssigned: Dead Code (Needs Admin Dropdown)
    
    NearestRiderAssigned --> BagQRScan: Rider Scans Bag
    BagQRScan --> OutForDelivery: Live GPS Map Stream
    
    StuckNotAssigned --> ManualRiderAssign: SuperAdmin Intervention
    ManualRiderAssign --> OutForDelivery: Static Status Text
    
    OutForDelivery --> OTPVerification: Customer 4-Digit OTP Verified
    OutForDelivery --> UnverifiedClick: Single Button Click (Fraud Risk)
    
    OTPVerification --> Delivered: Order Complete
    UnverifiedClick --> Delivered: Order Complete
```

---

## 3. Detailed Audit of the 5 Critical Quick-Commerce Workflows

### Workflow 1: Customer Order Lifecycle
- **Customer Action:** Selects address, adds items, chooses Cash on Delivery, clicks "Place Order".
- **Backend Trace (`ruchi-backend/controllers/order.controller.js`, L260–310):**
  - Creates record in `orders` table with status `PENDING`.
  - Creates child records in `orderitems` table.
  - Emits socket event `adminNewOrder`.
- **Verdict:** Works for basic placement, but fails quick-commerce due to lack of store geofencing and client-controlled pricing vulnerability (SEC-001).

### Workflow 2: Store Fulfillment & Preparation
- **Merchant Action (`admin/src/app/Orders/page.jsx`):**
  - Order appears on kitchen dashboard.
  - Merchant clicks "Accept" (`status = 'CONFIRMED'`) -> "Start Preparing" (`status = 'PREPARING'`) -> "Ready" (`status = 'READY_FOR_PICKUP'`).
- **Verdict:** Follows restaurant kitchen paradigm. Completely lacks itemized picking lists, barcode validation, shelf location indicators, and item substitution flows.

### Workflow 3: Delivery Dispatch & Transport
- **Current State:**
  - Automated dispatch service `startDeliveryAssignment` is never executed.
  - SuperAdmin must manually assign a rider in `mainadmin`.
  - Rider receives order in `delivery` portal and clicks "Pick Up Order".
- **Verdict:** Broken. In quick commerce, manual dispatch is impossible. Predictive proximity dispatch must occur automatically while the order is being packed.

### Workflow 4: Inventory Deduction & Replenishment
- **Current State:**
  - Zero inventory reservation or deduction code exists.
- **Verdict:** Completely Missing (0% implemented).

### Workflow 5: Real-Time Synchronization Across All Portals
- **Socket Implementation (`ruchi-backend/sockets/order.socket.js`):**
  - Uses Socket.io to emit `adminNewOrder`, `orderStatusUpdated`, `riderLocationUpdate`.
- **Flaws Identified:**
  1. Handshakes are unauthenticated (no JWT token required to connect).
  2. `io.emit("adminNewOrder", order)` broadcasts the customer's full address, name, phone, and cart globally to every connected WebSocket client on the internet.
  3. No room-scoping per store or per customer.

---

## 4. Required Workflow Remediation Checklist

1. [ ] Connect `startDeliveryAssignment()` to `order.controller.js` on `CONFIRMED` event.
2. [ ] Fix database foreign key constraint between `orders.deliveryPartnerId` and `users.id`.
3. [ ] Add mandatory customer delivery OTP verification endpoint `/delivery/verify-otp`.
4. [ ] Scope WebSocket rooms: `store_{id}`, `customer_{id}`, `rider_{id}` with JWT authentication.
5. [ ] Integrate automated inventory deduction upon `CONFIRMED` and replenishment upon `CANCELLED`.
