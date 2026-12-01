# RUCHI BAZAAR — PRIORITIZED SYSTEM REPAIR & ENGINEERING ROADMAP
**Target Environment:** Production (`ruchibazaar.in`, `admin.ruchibazaar.in`, `delivery.ruchibazaar.in`, `mainadmin.ruchibazaar.in`, `api.ruchibazaar.in`)  
**Deployment Strategy:** Zero-Downtime Staged Rollout with Automated Rollback Provisions  
**Total Estimated Engineering Effort:** ~42 Engineering Hours across 4 Sprints  

---

## 1. Executive Engineering Overview

This roadmap defines the precise sequence of engineering remedies required to resolve all 20 audited issues across the Ruchi Bazaar ecosystem. The plan is structured to eliminate financial theft vulnerabilities and unauthorized data exposure **first** (Sprint 1), stabilize the broken delivery fleet workflow **second** (Sprint 2), eliminate performance and database bottlenecks **third** (Sprint 3), and complete unfinished admin modules and disaster recovery **fourth** (Sprint 4).

```
+-----------------------------------------------------------------------------------------+
| SPRINT 1: CRITICAL SECURITY & FINANCIAL FRAUD PREVENTION (P0)                           |
| - SEC-001: Server-Side Price Calculation in POST /api/orders                            |
| - SEC-002: Socket.io Handshake Authentication & Room Access Control                     |
| - SEC-003: Removal of Raw Card Inputs / Razorpay SDK Integration                        |
+-----------------------------------------------------------------------------------------+
                                           |
                                           v
+-----------------------------------------------------------------------------------------+
| SPRINT 2: DELIVERY FLEET ORCHESTRATION & DATA INTEGRITY (P0 - P1)                       |
| - DB-002: Fix Foreign Key Constraint & Link between Orders & Delivery Partners          |
| - WF-002: Connect Automatic Rider Dispatch Trigger (startDeliveryAssignment)            |
| - WF-003: Delivery Completion OTP Verification                                          |
| - SEC-005: Separate User Roles (RESTAURANT_PARTNER vs DELIVERY_PARTNER)                 |
| - SEC-006: Order Finite State Machine Transition Enforcement                            |
+-----------------------------------------------------------------------------------------+
                                           |
                                           v
+-----------------------------------------------------------------------------------------+
| SPRINT 3: DATABASE MIGRATION, DATA PRIVACY & PERFORMANCE (P1 - P2)                      |
| - DB-001: DECIMAL(12, 2) Financial Column Migration                                     |
| - DB-005: Plaintext PII Masking & AES-256 Column Encryption                             |
| - PERF-001: Eliminate N+1 Query in Delivery Partner Listing                             |
| - PERF-002: Compound Composite Indexes on Orders Table                                  |
| - PERF-004: Redis-Backed Distributed Rate Limiting & Session Store                      |
| - INFRA-002: Database Connection Pool Expansion (max: 50)                               |
+-----------------------------------------------------------------------------------------+
                                           |
                                           v
+-----------------------------------------------------------------------------------------+
| SPRINT 4: ADMIN MODULE COMPLETION, UX POLISH & DISASTER RECOVERY (P2 - P3)              |
| - MOD-001: Dynamic SuperAdmin Modules (Fraud, Support, Zones, Settings)                 |
| - MOD-002: Dynamic Delivery Partner Rating Calculation                                  |
| - PERF-003: Checkout Page Dynamic Component Splitting                                   |
| - INFRA-001: Automated Daily Encrypted Offsite Database Backups                         |
+-----------------------------------------------------------------------------------------+
```

---

## 2. Staged Repair Execution Plan

### SPRINT 1: Critical Security & Financial Fraud Prevention (Immediate / P0)
*Target: Stop financial theft, eavesdropping, and regulatory non-compliance.*

#### 1.1 Fix Server-Side Price Calculation (SEC-001)
- **Files Modified:** `ruchi-backend/controllers/order.controller.js`
- **Dependencies:** None. Independent backend fix.
- **Requires Migration:** No.
- **Downtime Required:** No (zero-downtime hot reload via PM2).
- **Implementation:**
  1. Modify `createOrder` to reject `price` fields from the request body.
  2. Query `Dish.findAll({ where: { id: items.map(i => i.dishId), restaurantId } })`.
  3. Calculate `originalAmount`, `taxAmount`, and commission strictly using database values.
- **Verification Test:**
  Send a curl POST request with `{ dishId: 1, quantity: 2, price: 0.01 }`. Verify that the returned order total matches the actual menu price (`2 * database_price`) and ignores the `0.01` value.

#### 1.2 Secure Socket.io Handshake & Room Access (SEC-002)
- **Files Modified:** `ruchi-backend/sockets/order.socket.js`
- **Dependencies:** `jsonwebtoken`
- **Requires Migration:** No.
- **Downtime Required:** No.
- **Implementation:**
  1. Add `io.use((socket, next) => { ... })` checking `socket.handshake.auth.token`.
  2. Verify user role before allowing `joinAdminRoom`, `joinRestaurantRoom`, or `joinUserRoom`.
  3. Delete `io.emit("adminNewOrder", order)` global server-wide broadcast.
- **Verification Test:**
  Attempt unauthenticated connection; verify connection failure. Attempt `joinAdminRoom` with customer token; verify room join is rejected.

#### 1.3 Remove Phantom Card Collection & Integrate Razorpay SDK (SEC-003)
- **Files Modified:**
  - `ruchi/src/app/checkout/page.jsx`
  - `ruchi-backend/controllers/order.controller.js`
  - `ruchi-backend/routes/payment.routes.js` (copy verified controller from `ruchistore/backend`)
- **Dependencies:** Razorpay API keys in `.env`.
- **Requires Migration:** No.
- **Downtime Required:** No.
- **Implementation:**
  1. Remove raw Card Number, CVV, and Expiry inputs from `ruchi/src/app/checkout/page.jsx`.
  2. For online payments, launch standard Razorpay checkout modal via `Razorpay(options)`.
  3. Implement webhook / verification endpoint verifying HMAC signature:
     `crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex")`.
- **Verification Test:**
  Simulate online payment in Razorpay test mode; verify order and payment records update to `PAID` / `success` upon verified signature.

---

### SPRINT 2: Delivery Fleet Orchestration & Data Integrity (P0 - P1)
*Target: Restore automated delivery assignment, fix foreign key crash, enforce delivery OTP.*

#### 2.1 Align Foreign Key Constraint on `orders.deliveryPartnerId` (DB-002)
- **Files Modified:**
  - `ruchi-backend/models/deliveryPartner.model.js`
  - `ruchi-backend/models/order.model.js`
  - `ruchi-backend/models/index.js`
  - `ruchi-backend/services/deliveryAssignment.service.js`
- **Requires Migration:** Yes (alter table foreign key definition).
- **Downtime Required:** Minimal (< 2 minutes maintenance window or non-locking table alter).
- **Implementation:**
  1. Add `userId` foreign key to `deliverypartners` table.
  2. In `deliveryAssignment.service.js`, link candidate user to their `deliverypartners.id` so that `order.deliveryPartnerId` strictly inserts an existing `DeliveryPartner.id`.
- **Verification Test:**
  Assign an order to a delivery partner; verify MySQL accepts the insert without `ER_NO_REFERENCED_ROW_2`.

#### 2.2 Trigger Automated Delivery Dispatch (WF-002)
- **Files Modified:**
  - `ruchi-backend/controllers/order.controller.js`
- **Dependencies:** 2.1 must be completed first.
- **Requires Migration:** No.
- **Downtime Required:** No.
- **Implementation:**
  In `updateOrderStatus`, when status changes to `CONFIRMED` or `PREPARING`, invoke:
  `startDeliveryAssignment(order.id).catch(err => console.error("Auto dispatch error:", err));`
- **Verification Test:**
  Merchant marks order confirmed; assert nearest online rider receives `deliveryAssignmentRequest` socket event with 30s countdown.

#### 2.3 Enforce Delivery Completion OTP (WF-003)
- **Files Modified:**
  - `ruchi-backend/controllers/order.controller.js`
  - `ruchi-backend/controllers/delivery.controller.js`
  - `delivery/src/app/Orders/page.jsx`
  - `ruchi/src/app/Orders/page.jsx`
- **Requires Migration:** Yes (`ADD COLUMN deliveryOtp VARCHAR(6)` to `orders`).
- **Downtime Required:** No.
- **Implementation:**
  1. Generate 4-digit OTP upon order creation: `Math.floor(1000 + Math.random() * 9000).toString()`.
  2. Display OTP on customer order details screen.
  3. Modify `completeDelivery` endpoint to require `{ otp }` in request body; reject with HTTP 400 if OTP does not match.
- **Verification Test:**
  Rider attempts completion with wrong OTP -> HTTP 400. Rider submits correct OTP -> HTTP 200 and order marked `DELIVERED`.

#### 2.4 Differentiate User Roles (SEC-005)
- **Files Modified:**
  - `ruchi-backend/config/constants.js`
  - `ruchi-backend/controllers/auth.controller.js`
  - `ruchi-backend/controllers/deliveryPartner.controller.js`
- **Requires Migration:** Yes (`ALTER TABLE users MODIFY COLUMN role ENUM(...)`).
- **Implementation:**
  Separate role into `RESTAURANT_PARTNER` and `DELIVERY_PARTNER`. Update login queries to check specific roles.

---

### SPRINT 3: Database Precision, Privacy & Performance (P1 - P2)
*Target: Prevent financial rounding drift, encrypt PII, and optimize high-traffic queries.*

#### 3.1 Migrate Financial Columns to `DECIMAL(12, 2)` (DB-001)
- **Files Modified:**
  - `ruchi-backend/models/order.model.js`
  - `ruchi-backend/models/earning.model.js`
  - Database Migration Script
- **Requires Migration:** Yes.
- **Downtime Required:** Yes (5-minute scheduled off-peak maintenance window).
- **Migration SQL:**
  ```sql
  ALTER TABLE orders
    MODIFY COLUMN originalAmount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    MODIFY COLUMN subtotal DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    MODIFY COLUMN taxAmount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    MODIFY COLUMN deliveryFee DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    MODIFY COLUMN platformFee DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    MODIFY COLUMN totalAmount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    MODIFY COLUMN discount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    MODIFY COLUMN restaurantEarning DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    MODIFY COLUMN platformCommission DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    MODIFY COLUMN deliveryEarning DECIMAL(12, 2) NOT NULL DEFAULT 0.00;
  ```

#### 3.2 Field-Level Encryption & Aadhaar Masking (DB-005)
- **Files Modified:**
  - `ruchi-backend/models/deliveryPartner.model.js`
  - `ruchi-backend/utils/crypto.js`
- **Implementation:**
  Implement Sequelize getters and setters utilizing AES-256-GCM with a secret key configured via environment variable `KYC_ENCRYPTION_KEY`. Mask Aadhaar to `XXXXXXXX` + last 4 digits.

#### 3.3 Add Composite Indexes to Orders Table (PERF-002)
- **Files Modified:** Migration Script
- **Execution:**
  ```sql
  ALTER TABLE orders ADD INDEX idx_orders_user_created (userId, createdAt DESC);
  ALTER TABLE orders ADD INDEX idx_orders_rest_status (restaurantId, status, createdAt DESC);
  ALTER TABLE orders ADD INDEX idx_orders_delivery_status (deliveryPartnerId, deliveryStatus);
  ```

#### 3.4 Expand Connection Pool (INFRA-002)
- **Files Modified:** `ruchi-backend/config/db.js`
- **Implementation:** Set `max: 50, min: 5, acquire: 30000, idle: 10000`.

---

### SPRINT 4: Module Completeness & Disaster Recovery (P2 - P3)
*Target: Complete unfinished admin features, optimize bundles, automate backups.*

#### 4.1 Replace Mock MainAdmin Modules with Dynamic Models (MOD-001)
- **Files Modified:**
  - `ruchi-backend/models/` (add `supportTicket.model.js`, `serviceZone.model.js`)
  - `ruchi-backend/controllers/mainAdmin.controller.js`
- **Implementation:**
  Replace static JSON arrays in `getStaticModule` with real database tables and CRUD endpoints.

#### 4.2 Dynamic Delivery Partner Ratings (MOD-002)
- **Files Modified:** `ruchi-backend/controllers/delivery.controller.js`
- **Implementation:** Calculate average rating and breakdown dynamically by querying `Reviews` where `deliveryPartnerId = partner.id`.

#### 4.3 Automated Offsite Backups (INFRA-001)
- **Implementation:** Set up daily cron backing up MySQL database to encrypted Cloudflare R2 bucket.

---

## 3. Rollback & Disaster Recovery Procedures

| Failure Scenario | Rollback Procedure | Maximum Recovery Time (RTO) |
|---|---|---|
| **API Deployment Crash** | Revert PM2 to previous Git commit: `git checkout HEAD~1 && pm2 restart all` | < 60 seconds |
| **Failed Database Migration** | Run down migration: `npx sequelize-cli db:migrate:undo` | < 3 minutes |
| **Payment Gateway Issue** | Fallback to COD-only by toggling `ENABLE_ONLINE_PAYMENTS=false` in backend `.env` | < 30 seconds |
| **Socket Connection Loop** | Disable socket auto-dispatch via feature flag; orders revert to manual assignment | < 60 seconds |
