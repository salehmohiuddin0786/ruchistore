# RUCHI STORE — BACKEND RECOVERY AUDIT

## 1. Root Causes Identified
1. **Critical 500 Error on `GET /api/products` (`backend/controllers/product.controller.js:85`):**
   - `getProducts` explicitly requested `"total_sold"` in `Product.findAndCountAll({ attributes: [...] })`, which does not exist in `products` table or `Product.js`. Every storefront, category, and admin product list call to `/api/products` crashed with `ER_BAD_FIELD_ERROR: Unknown column 'Product.total_sold' in 'field list'`.
2. **Missing Demo Login & Role Discovery Endpoints:**
   - No unified `/api/auth/demo-roles` or `/api/auth/demo-login` endpoints existed, and `WAREHOUSE_STAFF` / `FINANCE_ADMIN` had no dedicated demo accounts.
3. **Prior Security & Stability Fixes Verified Active:**
   - Razorpay webhook raw-body HMAC fail-closed (`payment.controller.js`), `verifyPaymentSignature` fail-closed (`razorpayService.js`), COD-only guard (`order.controller.js`), `otpLimiter` on `/verify-otp` (`auth.routes.js`), `ShopPayout` persistence (`shopOwner.controller.js`), transactional `processRefund` (`admin.controller.js`), async `zlib` compression (`app.js`), and `multer@^2.5.0`.

---

## 2. Database & Migration Status
- MySQL `ruchi_store` (`localhost:3306`) connected cleanly (`55` tables, `129` backfilled `inventory_balances` rows).
- Dedicated demo accounts (`demo.*@ruchistore.local`) are idempotently provisioned by `POST /api/auth/demo-login` without modifying or exposing real user or admin accounts.
