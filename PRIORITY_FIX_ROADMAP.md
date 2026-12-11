# RUCHI STORE — PRIORITY FIX ROADMAP

> **Note:** No changes have been applied. This roadmap is ordered by risk reduction and production-blocking impact for execution after explicit approval.

---

## Phase 1: P0 — Production & Payment Blockers (Immediate)
1. **Fix Razorpay Webhook Verification (`backend/controllers/payment.controller.js:69-79`):**
   - Mount `express.raw({ type: "application/json" })` on `/api/payments/webhook`.
   - Require both `RAZORPAY_WEBHOOK_SECRET` and `x-razorpay-signature` (fail closed with `400`/`500` if absent).
   - Verify HMAC-SHA256 against the raw buffer using `crypto.timingSafeEqual`.
2. **Fail Closed on Razorpay Signature Fallback (`backend/services/razorpayService.js:51-54`):**
   - Remove `return true` when `!keySecret || keySecret.includes("placeholder")`. Throw/return `false` in production.
3. **Add Rate Limiting to `POST /api/auth/verify-otp` (`backend/routes/auth.routes.js:8`):**
   - Attach `otpLimiter` (or a dedicated strict brute-force limiter, e.g., 10 attempts / 15 min per IP+phone).
4. **Fix React Rules of Hooks in Portal Layouts (`shop-owner/layout.jsx`, `delivery/layout.jsx`):**
   - Move `if (pathname === ".../login")` below all hooks or split into a separate `(auth)`/`(portal)` layout group.

---

## Phase 2: P1 — Financial Integrity, RBAC & Hygiene (Week 1)
5. **Implement Real `shop_payouts` Ledger (`backend/controllers/shopOwner.controller.js:932-967`):**
   - Create a `shop_payouts` table/model, wrap `requestPayout` in a `transaction.LOCK.UPDATE` transaction, and deduct pending/paid payouts from available balance.
6. **Harden Admin `processRefund` (`backend/controllers/admin.controller.js:474-511`):**
   - Verify `order.payment_status === "PAID"`, enforce `0 < refundAmount <= remainingRefundable`, call Razorpay Refunds API for online payments, and wrap DB updates in a transaction.
7. **Lock Down Public `/register` Role Assignment (`backend/controllers/auth.controller.js:212`):**
   - Force `assignedRole = "CUSTOMER"` on `/register`; require `/register-shop` and `/register-delivery` for partner onboarding.
8. **Remove Hardcoded Secret Fallbacks & Prefilled Credentials:**
   - Remove static JWT/Razorpay fallback strings (`auth.middleware.js`, `auth.controller.js`, `socketHandler.js`, `order.controller.js`).
   - Clear pre-filled `"Admin@123"` default states in `admin/layout.jsx`, `shop-owner/layout.jsx`, `delivery/layout.jsx`.
   - Gate `smsService.js` OTP console logging strictly to explicit dev mode.

---

## Phase 3: P2 — Performance, Dependencies & Hardening (Week 2+)
9. **Replace Synchronous Compression (`backend/app.js:48-71`):** Switch from `zlib.*Sync` to async `compression` or Nginx/Cloudflare gzip/brotli.
10. **Upgrade Dependencies:** Upgrade `multer` (`1.4.5-lts.1` -> `2.x`) and dynamically import or replace `xlsx@0.18.5`.
11. **Migrate Raw `<img>` to `next/image` & Phase Out `localStorage` JWTs:** Convert the `16` raw `<img>` tags and rely exclusively on `HttpOnly` cookies.
12. **Expand Automated Tests:** Add integration tests for `/api/payments/webhook`, `/api/payments/verify`, `/api/auth/verify-otp`, `/api/admin/refunds`, and `/api/shop-owner/payout`.
