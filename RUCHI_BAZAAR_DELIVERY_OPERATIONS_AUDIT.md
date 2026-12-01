# RUCHI BAZAAR — DELIVERY OPERATIONS AUDIT (ZEPTO COMPARISON)

**Target System:** Delivery Fleet Web Application (`delivery`, Port 4002) -> `https://delivery.ruchibazaar.in`  
**Reference Benchmark:** Zepto Hyperlocal Fleet Dispatch & Delivery Protocol  
**Audit Date:** November 28, 2026  
**Audit Standard:** Dispatch Latency (<60s), Turn-by-Turn Navigation, Non-Repudiation (OTP)  
**Mode:** Read-Only Verification  

---

## 1. Executive Summary

In a 10-minute delivery model, fleet logistics is the most time-critical component. The dispatch algorithm must locate, assign, and commit an idle rider within **60 seconds** of order confirmation, often positioning the rider at the dark store dispatch bay *before* the bag is even finished packing.

The audit of `https://delivery.ruchibazaar.in` and the backend assignment engine reveals **critical architectural failures, disconnected auto-dispatch services, and foreign key constraint errors** that prevent reliable automated delivery.

### Delivery Operations Readiness Score: 20 / 100

---

## 2. Critical Delivery Failures Identified

### A. The Foreign Key Constraint Conflict (P0 — DB-002)
- **Files:** `ruchi-backend/models/order.model.js` & `deliveryAssignment.service.js`
- **Defect:**
  The `orders` table defines `deliveryPartnerId` with a foreign key constraint referencing `deliverypartners.id`. However, the `deliverypartners` table has **0 rows** in production.
  Meanwhile, rider user accounts are stored in the `users` table with `role: "partner"`.
  When the assignment code attempts to assign an order to a rider by setting `deliveryPartnerId = user.id`, MySQL rejects the statement with:
  `ER_NO_REFERENCED_ROW_2: Cannot add or update a child row: a foreign key constraint fails`.
- **Operational Impact:** Automated delivery partner assignment crashes and fails at the database level.

### B. Disconnected Automated Rider Dispatch (P1 — WF-002)
- **File:** `ruchi-backend/services/deliveryAssignment.service.js`
- **Defect:**
  The backend contains an automated geospatial assignment function (`startDeliveryAssignment`) designed to query nearby riders within a radius. However, **this function is never invoked** by `order.controller.js` or any socket event listener.
- **Operational Impact:** All incoming orders remain in `NOT_ASSIGNED` status indefinitely until a human administrator manually opens the SuperAdmin console and selects a delivery rider from a dropdown.

### C. Delivery Completion Without OTP Verification (P1 — WF-003)
- **File:** `delivery/src/app/Orders/page.jsx`
- **Defect:**
  When a delivery partner delivers an order, they click a single button "Complete Delivery".
  The backend immediately marks the order `DELIVERED`.
- **Operational Impact:**
  Zepto strictly enforces a **4-digit customer delivery OTP** displayed on the customer's mobile screen that the rider must enter into the rider app. Without OTP verification:
  - Riders can falsely mark orders as delivered while keeping the goods.
  - High customer dispute rates and chargeback liabilities.

---

## 3. Comparison with Zepto Delivery Fleet Standards

| Capability | Zepto Delivery Fleet Standard | Ruchi Bazaar Current (`delivery`) | Status |
|---|---|---|---|
| **Rider Assignment** | Automated predictive dispatch within 60s of order placement | Dead code; requires manual admin intervention | Broken |
| **Pickup Verification** | Rider scans QR barcode on sealed grocery bag at dispatch counter | Verbal check; rider presses button with no barcode validation | Missing |
| **Navigation Link** | 1-Click deep link to Google Maps / Apple Maps turn-by-turn routing | Raw text address displayed; no GPS routing integration | Partially Working |
| **Live Geolocation Streaming** | Rider device streams lat/lng every 5 seconds to server via WebSocket | Rider coordinates are not tracked or streamed during transit | Missing |
| **Delivery Proof** | Mandatory 4-digit customer OTP or doorstep geo-photo | Single button click with zero verification | Missing |
| **Multi-Order Batching** | Dynamic batching of 2 orders going to the same apartment complex | Single order handling only | Missing |
| **Cash on Delivery Handover** | Rider enters exact cash collected; auto-reconciled against digital ledger | Basic COD note; no cash-in-hand limit enforcement | Partially Working |

---

## 4. Required Fleet Remediation Plan

1. **Fix Foreign Key Constraint:** Re-point `orders.deliveryPartnerId` to `users.id` (or ensure `deliverypartners` table is populated).
2. **Hook Up Auto-Dispatch Engine:** Trigger `startDeliveryAssignment()` immediately upon order confirmation via background event queue.
3. **Implement Mandatory Customer OTP:** Generate a random 4-digit OTP during order creation; enforce verification on `/delivery/complete`.
4. **Deploy Live Rider Geolocation Streaming:** Add high-frequency GPS tracking in the delivery portal that pushes coordinate updates to the customer map view.
