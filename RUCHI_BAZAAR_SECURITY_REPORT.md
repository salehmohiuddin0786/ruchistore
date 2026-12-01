# RUCHI BAZAAR — ENTERPRISE SECURITY AUDIT REPORT
**Target Systems:**
- Customer Storefront: `https://ruchibazaar.in` (`ruchi`)
- Partner Portal: `https://admin.ruchibazaar.in` (`admin`)
- Delivery Partner Portal: `https://delivery.ruchibazaar.in` (`delivery`)
- MainAdmin Console: `https://mainadmin.ruchibazaar.in` (`mainadmin`)
- Backend API: `https://api.ruchibazaar.in` (`ruchi-backend`)

**Security Assessment Standard:** OWASP Top 10 (2021), OWASP ASVS v4.0, PCI-DSS v4.0, DPDP Act 2023  
**Audit Mode:** Read-Only Static Code Analysis & Architecture Security Inspection  
**Overall Security Score:** **45 / 100**

---

## 1. Executive Summary
A comprehensive security review of the Ruchi Bazaar codebase was conducted. The application demonstrates solid baseline practices including Bcrypt password hashing (10 rounds), Helmet HTTP security headers, CORS origin restriction, and basic rate limiting on authentication routes.

However, several **P0 (Critical)** and **P1 (High)** vulnerabilities were identified across authentication, authorization, payment handling, and real-time communication channels that expose the platform to severe financial fraud, unauthorized data disclosure, and regulatory non-compliance.

---

## 2. Security Findings Matrix

| Finding ID | Vulnerability Title | Category | Severity | Affected Component / File | OWASP Mapping |
|---|---|---|---|---|---|
| **SEC-001** | Client-Controlled Price Tampering | Financial Integrity | **P0 - Critical** | `ruchi-backend/controllers/order.controller.js` | A01: Broken Access Control |
| **SEC-002** | Unauthenticated WebSocket Rooms & Global Broadcast | Data Exposure / Auth Bypass | **P0 - Critical** | `ruchi-backend/sockets/order.socket.js` | A01: Broken Access Control / A07: Auth Failures |
| **SEC-003** | Phantom Card & UPI Collection / Direct PCI-DSS Non-Compliance | Payment Security | **P0 - Critical** | `ruchi/src/app/checkout/page.jsx` | PCI-DSS SAQ A-EP / A02: Cryptographic Failures |
| **SEC-004** | Plaintext PII Storage (Aadhaar, PAN, Bank Details) | Data Privacy & Compliance | **P1 - High** | `ruchi-backend/models/deliveryPartner.model.js` | A02: Cryptographic Failures / DPDP Act 2023 |
| **SEC-005** | Ambiguous Partner Role Conflation (Merchant vs Rider) | Access Control | **P1 - High** | `ruchi-backend/controllers/auth.controller.js` | A01: Broken Access Control |
| **SEC-006** | Missing State Transition Validation on Orders | Business Logic | **P1 - High** | `ruchi-backend/controllers/order.controller.js` | A04: Insecure Design |
| **SEC-007** | Lack of JWT Expiry Revocation / Refresh Token Architecture | Session Management | **P2 - Medium** | `ruchi-backend/utils/generateToken.js` | A07: Identification & Auth Failures |
| **SEC-008** | Debug Stack Trace Exposure in Non-Production | Info Disclosure | **P2 - Medium** | `ruchi-backend/middlewares/error.middleware.js` | A05: Security Misconfiguration |

---

## 3. Deep-Dive Vulnerability Analysis

### SEC-001: Client-Controlled Price Tampering (P0 - Critical)
- **File:** `ruchi-backend/controllers/order.controller.js` (Lines 279–281, 421–428)
- **Vulnerability:** When a customer places an order via `POST /api/orders`, the backend calculates `originalAmount` by reducing `item.price` supplied in the request payload:
  ```javascript
  const originalAmount = items.reduce((sum, item) => {
    return sum + Number(item.price || 0) * Number(item.quantity || 1);
  }, 0);
  ```
  The backend **never queries the database `Dish` table to fetch or verify current dish prices**.
- **Impact:** An attacker using browser DevTools, Postman, or a mobile proxy can alter `price: 1` or `price: 0.01` for any expensive item. The order total is calculated from the tampered price, recorded into `OrderItems`, recorded into `Orders`, and a payment record is generated for ₹1.
- **Remediation:**
  The backend must accept only `{ dishId, quantity }` from the client. The controller must fetch all `Dish` records matching the IDs from the database, verify availability, and compute the subtotal strictly using database prices:
  ```javascript
  const dishIds = items.map(i => i.dishId);
  const dbDishes = await Dish.findAll({ where: { id: dishIds, restaurantId, isAvailable: true } });
  // Compute subtotal from dbDishes strictly
  ```

---

### SEC-002: Unauthenticated WebSocket Rooms & Global Order Broadcast (P0 - Critical)
- **File:** `ruchi-backend/sockets/order.socket.js` (Lines 18–50, 112–114)
- **Vulnerability:**
  1. Socket.io connections are accepted without any JWT handshake authentication (`io.use(...)`).
  2. Any client can join administrative and private rooms:
     ```javascript
     socket.on("joinAdminRoom", () => { socket.join("admin"); });
     socket.on("joinRestaurantRoom", (id) => { socket.join(`restaurant_${id}`); });
     socket.on("joinUserRoom", (id) => { socket.join(`user_${id}`); });
     ```
  3. Every time any customer places an order, the server broadcasts it globally to all connected clients:
     ```javascript
     io.emit("adminNewOrder", order); // Broadcast to every connected socket on the internet!
     ```
- **Impact:** Any anonymous user or competitor can open a WebSocket connection, subscribe to `"admin"`, or simply listen to `adminNewOrder`, and receive the real-time stream of all customer names, phone numbers, delivery addresses, order items, and payment amounts across the platform.
- **Remediation:**
  1. Implement Socket.io authentication middleware verifying JWT tokens during connection handshake.
  2. Verify that `socket.user.role === 'admin'` before allowing `joinAdminRoom`.
  3. Verify that `socket.user.id === restaurant.ownerId` before allowing `joinRestaurantRoom`.
  4. Immediately eliminate `io.emit("adminNewOrder", order)` global broadcasts.

---

### SEC-003: Phantom Card & UPI Collection / Direct PCI-DSS Non-Compliance (P0 - Critical)
- **File:** `ruchi/src/app/checkout/page.jsx` (Lines 1831–1899, 1032–1056)
- **Vulnerability:**
  The customer checkout page renders HTML form fields collecting:
  - Raw 16-digit Card Number
  - Cardholder Name
  - Expiry Date (MM/YY)
  - 3-digit CVV
  - UPI ID
  When the customer clicks "Place Order", the frontend code **completely discards these payment inputs** and merely submits `paymentMethod: "card"` or `"upi"` to the backend. No payment gateway (Razorpay/Stripe) is invoked, and no money is charged.
- **Impact:**
  - Severe PCI-DSS compliance violation: Collecting raw PAN and CVV in uncertified web forms without a PCI-compliant tokenized iframe (SAQ A-EP).
  - High operational conflict: Customers believe their card was charged, but the order arrives marked "Pending" or "Cash", leading to delivery friction, disputes, and severe brand damage.
- **Remediation:**
  Remove custom card and CVV form inputs immediately. Integrate Razorpay Standard Checkout SDK / Iframe or redirect to a verified payment gateway so payment data never touches custom frontend code.

---

### SEC-004: Plaintext PII Storage for Delivery Partners (P1 - High)
- **File:** `ruchi-backend/models/deliveryPartner.model.js` (Lines 45–100)
- **Vulnerability:**
  Sensitive personal identity and financial attributes are stored unencrypted in the `DeliveryPartners` database table:
  - `aadhaarNumber` (12-digit Indian National Identity)
  - `panNumber` (Permanent Account Number)
  - `bankAccountNumber`
  - `ifscCode`
  - `drivingLicenseNumber`
  - `voterId`
- **Impact:**
  Violation of the Aadhaar Act, 2016 (Regulation on storing unmasked Aadhaar numbers) and the Digital Personal Data Protection (DPDP) Act, 2023. In the event of a database dump or read access, riders' complete identity and banking details are compromised.
- **Remediation:**
  1. Mask Aadhaar numbers to show only the last 4 digits (`XXXXXXXX1234`).
  2. Apply AES-256-GCM field-level encryption for sensitive KYC data using server-side keys managed outside the database.

---

### SEC-005: Ambiguous Partner Role Conflation (P1 - High)
- **File:** `ruchi-backend/controllers/auth.controller.js` and `ruchi-backend/controllers/deliveryPartner.controller.js`
- **Vulnerability:**
  Both Restaurant Merchants and Delivery Riders are registered with `role: "partner"` in the `Users` table:
  - Restaurant Owner: `User.role = "partner"` (links to `Restaurants`)
  - Delivery Partner: `User.role = "partner"` (links to `DeliveryPartners`)
- **Impact:**
  1. In `deliveryAssignment.service.js`, the assignment engine queries `User.findAll({ where: { role: { [Op.in]: ["delivery", "partner"] } } })`. A restaurant owner who toggles availability can be assigned delivery runs!
  2. In `deliveryPartner.controller.js`, a restaurant owner can log into the delivery portal using `/api/delivery-partner/login` because their role is `"partner"`.
- **Remediation:**
  Explicitly separate roles in `User.role`:
  - `MERCHANT` / `RESTAURANT_PARTNER`
  - `DELIVERY_PARTNER` / `RIDER`
  - `CUSTOMER`
  - `ADMIN`

---

### SEC-006: Missing State Machine Validation on Orders (P1 - High)
- **File:** `ruchi-backend/controllers/order.controller.js` (Line 708)
- **Vulnerability:**
  `updateOrderStatus` takes `status` directly from `req.body` and applies it without checking the current order status:
  ```javascript
  const updates = { status };
  await order.update(updates);
  ```
- **Impact:**
  A merchant or admin can transition an order from `cancelled` directly to `delivered`, or from `pending` to `delivered`, bypassing payment, preparation, and rider pickup steps.
- **Remediation:**
  Implement a strict Finite State Machine (FSM):
  ```javascript
  const ALLOWED_TRANSITIONS = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["preparing", "cancelled"],
    preparing: ["ready", "cancelled"],
    ready: ["out_for_delivery", "cancelled"],
    out_for_delivery: ["delivered", "cancelled"],
    delivered: [],
    cancelled: []
  };
  ```

---

### SEC-007: Static Long-Lived JWTs Without Revocation (P2 - Medium)
- **File:** `ruchi-backend/utils/generateToken.js`
- **Vulnerability:** JWTs are signed with a hardcoded 7-day expiration (`expiresIn: "7d"`). There is no refresh token rotation, no token revocation table, and no `tokenVersion` check on user logout or password reset.
- **Remediation:** Implement short-lived access tokens (15–30 minutes) paired with secure HttpOnly refresh tokens.

---

### SEC-008: Stack Trace Exposure in Non-Production (P2 - Medium)
- **File:** `ruchi-backend/middlewares/error.middleware.js` (Line 28)
- **Vulnerability:** If `NODE_ENV` is undefined or set to anything other than `"production"`, unhandled exception stack traces with server file paths and internal logic are returned directly in the HTTP JSON response.
- **Remediation:** Default to sanitizing stack traces unless explicitly enabled via `DEBUG=true` in development.
