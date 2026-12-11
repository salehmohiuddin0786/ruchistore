# RUCHI STORE — SECURITY AUDIT

## 1. Verified Controls
- **Demo Account Isolation (`auth.controller.js`, `auth.middleware.js`):**
  - Dedicated `demo.*@ruchistore.local` accounts are used; real user and production `admin@store` credentials are never exposed.
  - Demo login authenticates through the real backend and issues signed `HttpOnly` + Bearer JWTs (`isDemo: true`).
  - `protect` blocks `DELETE` operations from demo sessions (`403 DEMO_DELETE_FORBIDDEN`).
- **RBAC & Role Isolation:**
  - Verified `CUSTOMER` receives `403` on `/api/wholesale/*`, `/api/warehouse/*`, `/api/reports/*`, `/api/admin/*`.
  - `FINANCE_ADMIN` access in `admin/layout.jsx` is strictly scoped to `/admin/wholesale` and `/admin/payments`.
- **Payment & Auth Hardening:**
  - Webhook raw-body HMAC fail-closed (`payment.controller.js`), Razorpay signature fail-closed (`razorpayService.js`), COD-only guard (`order.controller.js`), `otpLimiter` on `/verify-otp`, `multer@^2.5.0`.
