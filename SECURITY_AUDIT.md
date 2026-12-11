# RUCHI STORE — SECURITY AUDIT (CURRENT + HYBRID B2B/B2C REQUIREMENTS)

## 1. Recently Remediated Vulnerabilities (Verified Fixed in Codebase)
- **Webhook Signature Bypass Fixed:** `backend/controllers/payment.controller.js` + `app.js` now enforce fail-closed raw-body HMAC-SHA256 verification (`crypto.timingSafeEqual`).
- **Payment Signature Fallback Fixed:** `backend/services/razorpayService.js` fails closed unless explicit dev mock flag is set.
- **COD-Only Guard Enforced:** `backend/controllers/order.controller.js` rejects `RAZORPAY`/`ONLINE` orders unless `ENABLE_ONLINE_PAYMENTS=true`.
- **OTP Brute-Force Protection:** `POST /api/auth/verify-otp` now enforces `otpLimiter`; dev OTP console logging gated out of production.
- **Public Role Self-Assignment Closed:** `POST /api/auth/register` restricted to `CUSTOMER`.
- **Hardcoded JWT & Credential Prefills Removed:** Static fallback secrets removed from auth middleware/controller/socket handler; portal login forms no longer prefill `Admin@123`.
- **Financial Integrity Hardened:** `ShopPayout` persistence + row locking added (`shopOwner.controller.js`); `processRefund` wrapped in transaction with `PAID` & balance checks (`admin.controller.js`).
- **Multer Upgraded:** `multer@^2.5.0` installed.

---

## 2. Security Controls Mandatory for Hybrid B2B + B2C Expansion
1. **Strict B2B Pricing Isolation:** `CUSTOMER` tokens must receive `403 Forbidden` on all `/api/wholesale/*` and `/api/purchase-orders/*` endpoints. Wholesale prices must never be serialized into public `/api/products` responses.
2. **Shop-Level Data Isolation:** Every `SHOP_OWNER` query on `inventory_balances`, `purchase_orders`, `invoices`, `credit_accounts`, and `shop_payouts` must filter by `shop_id = req.shop.id` (derived from `req.user.id`, never `req.body.shopId`).
3. **Immutable Inventory & Financial Ledgers:** Never expose raw `PUT /inventory` quantity overwrites. Every stock delta must pass through transactional `inventoryService` + `stock_movements`.
4. **Separate Delivery & Warehouse Roles:** `DELIVERY_PARTNER` must only access assigned B2C orders; `WAREHOUSE_STAFF` must only access warehouse operations and B2B PO fulfilment.
5. **Audit Logging:** Every admin/finance/warehouse override (pricing, credit limit, settlement, refund, manual stock adjustment) must write to `audit_logs`.
6. **Input Validation & Idempotency:** Enforce schema validation (e.g., Zod/Joi) and idempotency keys on B2B PO submission, payment callbacks, and settlement disbursements.
