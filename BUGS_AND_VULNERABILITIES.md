# RUCHI STORE — CONSOLIDATED BUGS & VULNERABILITIES REGISTER

| ID | Severity | Category | File & Line(s) | Summary |
|---|---|---|---|---|
| **RS-001** | **CRITICAL** | Payment Security | `backend/controllers/payment.controller.js:69-79` | Webhook skips signature verification when `x-razorpay-signature` is omitted; hashes `JSON.stringify(req.body)` instead of raw request buffer. |
| **RS-002** | **CRITICAL** | Payment Security | `backend/services/razorpayService.js:51-54` | `verifyPaymentSignature` returns `true` if `RAZORPAY_KEY_SECRET` is missing or contains `"placeholder"`. |
| **RS-003** | **HIGH** | Financial / Logic | `backend/controllers/shopOwner.controller.js:932-967` | `requestPayout` returns a mock `PROCESSING` response without saving a payout record or deducting prior payouts. |
| **RS-004** | **HIGH** | Payment / Admin | `backend/controllers/admin.controller.js:474-511` | `processRefund` updates DB to `REFUNDED` without calling Razorpay Refunds API, validating `PAID` status, checking amount bounds, or using a transaction. |
| **RS-005** | **HIGH** | Auth / Rate Limit | `backend/routes/auth.routes.js:8` | `POST /api/auth/verify-otp` has no rate-limit middleware (`otpLimiter` only protects `/send-otp`). |
| **RS-006** | **HIGH** | Frontend Bug | `frontend/src/app/shop-owner/layout.jsx:29-42`, `delivery/layout.jsx:28-35` | Early return on `/login` before React hooks (`useAuth`, `useToast`, `useState`, `useEffect`) violates Rules of Hooks. |
| **RS-007** | **MEDIUM** | Auth / RBAC | `backend/controllers/auth.controller.js:212` | Public `/register` lets users self-assign `SHOP_OWNER` or `DELIVERY_PARTNER` without creating `Shop`/`DeliveryPartner` records. |
| **RS-008** | **MEDIUM** | Secrets Hygiene | `auth.middleware.js:19,48`, `auth.controller.js:9-10`, `socketHandler.js:39`, `order.controller.js:308` | Hardcoded fallback JWT secrets and `"rzp_test_placeholder"` fallback key in source code. |
| **RS-009** | **MEDIUM** | Frontend Security | `admin/layout.jsx:39-40`, `shop-owner/layout.jsx:47-48`, `delivery/layout.jsx:39-40` | Pre-filled default credentials (`admin@store`, `owner@store`, `delivery@store` / `Admin@123`) in client component state. |
| **RS-010** | **MEDIUM** | Security / PII | `backend/services/smsService.js:45-50` | Logs plaintext 6-digit OTP to stdout regardless of `NODE_ENV`. |
| **RS-011** | **MEDIUM** | Performance | `backend/app.js:48-71` | Synchronous `zlib.brotliCompressSync` / `gzipSync` blocks the Node.js event loop. |
| **RS-012** | **MEDIUM** | Dependencies | `backend/package.json` (`multer@1.4.5-lts.1`), `frontend/package.json` (`xlsx@0.18.5`) | Packages with known upstream CVEs; upgrade `multer` to `2.x` and replace/sandbox `xlsx`. |
| **RS-013** | **LOW** | Rate Limiting | `backend/middleware/rateLimit.middleware.js:4,17` | `apiLimiter` (1000/15m) and `authLimiter` (50/15m) are overly permissive for production. |
| **RS-014** | **LOW** | Frontend Perf | `frontend/src/` (`16` occurrences in `10` files) | Raw `<img>` tags bypass Next.js `<Image>` optimization; `localStorage` used for JWT (`41` refs) alongside `HttpOnly` cookies. |
