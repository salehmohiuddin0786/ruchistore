# RUCHI STORE — API SECURITY AUDIT

## 1. Rate Limiting (`backend/middleware/rateLimit.middleware.js`, `routes/auth.routes.js`)
| Limiter | Current Window & Max | Assessment |
|---|---|---|
| `apiLimiter` | 15 min / **1000 reqs** | Permissive for API abuse/scraping; tighten per-IP or per-user limits for sensitive endpoints. |
| `authLimiter` | 15 min / **50 reqs** | Too high for credential-stuffing defense on `/login` and `/register`; recommend `10–15` per 15 min. |
| `otpLimiter` | 5 min / **10 reqs** | Applied to `POST /send-otp`, **missing** on `POST /verify-otp` (`backend/routes/auth.routes.js:8`). |

---

## 2. Endpoint-Specific Findings
1. **`POST /api/payments/webhook` (`backend/routes/payment.routes.js:8`, `controllers/payment.controller.js:69-79`):**
   - Public endpoint (expected for Razorpay webhooks), **CRITICAL** bypass when `x-razorpay-signature` header is missing (`if (webhookSecret && signature)`).
   - Uses `JSON.stringify(req.body)` instead of raw request bytes (`express.raw({ type: "application/json" })`), which can fail valid Razorpay signatures or mismatch canonical formatting.
2. **`POST /api/payments/verify` (`backend/routes/payment.routes.js:7`, `controllers/payment.controller.js`):**
   - Properly protected by `protect` and ownership check (`order.user_id !== req.user.id && req.user.role !== "ADMIN"`).
   - Undermined by `razorpayService.js:51-54` returning `true` if `RAZORPAY_KEY_SECRET` is empty or contains `"placeholder"`.
3. **`POST /api/shop-owner/payout` (`backend/controllers/shopOwner.controller.js:932-967`):**
   - Protected by `SHOP_OWNER`/`ADMIN`, but lacks idempotency, DB persistence, and balance deduction.
4. **`POST /api/admin/refunds` (`backend/controllers/admin.controller.js:474-511`):**
   - Protected by `ADMIN`, but performs DB-only refund status mutation without gateway execution or state/amount guards.
5. **`POST /api/orders` (`backend/controllers/order.controller.js:84-349`):**
   - Strong server-authoritative pricing (`calculateOrderPricing`), row-locked inventory reservation (`reserveInventory`), and single-transaction commit.
   - Minor note: line `308` falls back to `"rzp_test_placeholder"` if `NEXT_PUBLIC_RAZORPAY_KEY_ID` and `RAZORPAY_KEY_ID` are unset.

---

## 3. Input Validation & Transport Security
- **Uploads (`upload.middleware.js`):** Validates MIME type + extension and enforces `5MB` (products/shops) and `10MB` (documents) limits. Upgrade `multer` from `1.4.5-lts.1` to `2.x`.
- **Reverse Proxy Alignment (`frontend/next.config.mjs:35-46`):** Rewrites `/api/:path*` and `/uploads/:path*` to `BACKEND_INTERNAL_URL || "http://localhost:7002"`, reducing cross-origin exposure when accessed via the Next.js origin.
