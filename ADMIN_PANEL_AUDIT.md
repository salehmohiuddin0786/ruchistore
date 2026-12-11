# RUCHI STORE — ADMIN, SHOP OWNER & DELIVERY PORTAL AUDIT

## 1. Portal Coverage (Verified Routes)
- **Admin Portal (`/admin/*` — 11 pages):** `dashboard`, `orders`, `shops`, `delivery-partners`, `users`, `products`, `categories`, `payments`, `commissions`, `coupons`, `support`.
- **Shop Owner Portal (`/shop-owner/*` — 12 pages):** `login`, `dashboard`, `orders`, `products`, `inventory`, `categories`, `coupons`, `offers`, `earnings`, `shop`, `profile`, `settings`.
- **Delivery Partner Portal (`/delivery/*` — 6 pages):** `login`, `dashboard`, `orders`, `order/[id]`, `earnings`, `profile`.

---

## 2. Portal Security & Business Logic Findings

### 2.1 Admin Portal (`admin/layout.jsx` & `admin.controller.js`)
- **Backend RBAC:** All `/api/admin/*` routes are strictly gated by `protect` + `authorize("ADMIN")` (`backend/routes/admin.routes.js`).
- **Refund Defect (`admin.controller.js:474-511`):** `processRefund` records `status: "PROCESSED"` in `Refund` and marks `Order` as `REFUNDED` without calling Razorpay's Refunds API, validating `order.payment_status === "PAID"`, or preventing over-refunding/duplicate refunds.
- **Admin Login Prefill (`admin/layout.jsx:39-40`):** Defaults `adminEmail` to `"admin@store"` and `adminPassword` to `"Admin@123"` in client state.
- **Hardcoded Fallback Passwords on Admin Provisioning (`admin.controller.js:620,685`):** `createShop` and `createDeliveryPartner` default omitted passwords to `"Admin@123"` instead of requiring a password or generating a one-time random setup token.

### 2.2 Shop Owner Portal (`shop-owner/layout.jsx` & `shopOwner.controller.js`)
- **Payout Persistence Defect (`shopOwner.controller.js:932-967`):** `requestPayout` computes `grossSales - totalCommission` over all `DELIVERED` orders and returns a synthetic `PO-...` reference with `status: "PROCESSING"` without writing to any payout table or subtracting prior withdrawals.
- **Rules of Hooks Bug (`shop-owner/layout.jsx:29-42`):** Early return before hooks on `/shop-owner/login`.
- **Credential Prefill (`shop-owner/layout.jsx:47-48`):** Pre-fills `"owner@store"` / `"Admin@123"`.

### 2.3 Delivery Partner Portal (`delivery/layout.jsx`)
- **Rules of Hooks Bug (`delivery/layout.jsx:28-35`):** Early return before hooks on `/delivery/login`.
- **Credential Prefill (`delivery/layout.jsx:39-40`):** Pre-fills `"delivery@store"` / `"Admin@123"`.
- **Real-Time Dispatch:** Uses Socket.IO `delivery:join` and `delivery:offer` with a 30-second countdown (`delivery/layout.jsx:79-87`).
