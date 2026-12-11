# RUCHI STORE — SECURITY REPORT

1. **Authentication & Demo Isolation:** Signed `HttpOnly` + Bearer JWTs (`JWT_SECRET` required, no static fallbacks); demo accounts use dedicated `demo.*@ruchistore.local` records with `isDemo: true` and `DELETE` blocked (`403 DEMO_DELETE_FORBIDDEN`).
2. **RBAC & Data Isolation:** `CUSTOMER` blocked (`403`) from `/api/wholesale/*`, `/api/warehouse/*`, `/api/reports/*`, `/api/admin/*`. `SHOP_OWNER` queries scoped by `req.user.id` -> `shop.id`.
3. **Payment & Financial Integrity:** COD-only mode enforced on `POST /api/orders`; Razorpay webhook raw-body HMAC & signature verification fail closed; `ShopPayout` & `processRefund` use row-locked transactions.
4. **Rate Limiting & Uploads:** `otpLimiter` on `/send-otp` and `/verify-otp`; `authLimiter` (`15/15m`), `apiLimiter` (`400/15m`), `multer@^2.5.0`.
