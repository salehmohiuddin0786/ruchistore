# RUCHI STORE — EXECUTIVE SUMMARY

**Audit Scope:** Complete Read-Only Technical, Security, Database, Performance, Responsiveness & Production-Readiness Audit of **Ruchi Store** (`g:\Usama\Usama\ruchistore`)  
**Audit Mode:** Strict Read-Only (no source files, dependencies, database records, or runtime configurations were modified)  
**Overall Production Readiness:** **Conditional / Needs Targeted Security & Financial Hardening (7.6 / 10)**

---

## 1. Platform Overview (Verified Architecture)
Ruchi Store is a Zepto-style quick-commerce grocery platform built on a decoupled Node.js + Next.js stack:
- **Backend API (`backend/`):** Express `4.21.2`, Sequelize `6.37.5`, MySQL2 `3.12.0`, Socket.IO `4.8.1`, Razorpay `2.9.8`, Multer `1.4.5-lts.1`, Helmet `8.3.0`, CORS `2.8.5`, `express-rate-limit` `7.5.0`. Configured for port `7002` (`server.js:19`).
- **Frontend (`frontend/`):** Next.js `15.1.7` (React `19.0.0`, Tailwind CSS v4), configured for port `4007` (`package.json`), serving **56 App Router pages** across Customer Storefront, Admin Portal (`/admin/*`), Shop Owner Portal (`/shop-owner/*`), and Delivery Partner Portal (`/delivery/*`).
- **Database (`ruchi_store` MySQL):** **33 tables**, **43 foreign keys**, and **112 indexes** verified via read-only schema inspection.

---

## 2. Architectural Strengths
1. **Integer Paise Pricing & Server-Authoritative Totals:** `backend/services/pricingService.js` computes product discounts, 5% GST, ₹299 free-delivery threshold, and coupon rules in integer paise (`utils/money.js`), preventing client-side price tampering.
2. **Row-Locked Inventory Ledger:** `backend/services/inventoryService.js` uses `transaction.LOCK.UPDATE` row-level locks and writes an `InventoryTransaction` audit trail on reservation/release.
3. **Normalized MySQL Schema:** All monetary columns use `DECIMAL` rather than `FLOAT` (only 4 non-monetary `FLOAT` columns exist: `delivery_locations.{accuracy,heading,speed}` and `shops.delivery_radius`).
4. **JWT-Authenticated Socket.IO Rooms:** `backend/sockets/socketHandler.js` enforces JWT verification in `io.use` and checks ownership/role on `order:join`.
5. **Passing Core Unit Tests:** `node tests/run-tests.js` executed cleanly (exit code 0, all 6/6 unit tests passed covering `money.js`, `pricingService.js`, and `orderStateMachine.js`).

---

## 3. Critical & High-Priority Risks Summary

| Severity | Finding | Primary Location |
|---|---|---|
| **CRITICAL** | Razorpay webhook signature check silently bypassed if `x-razorpay-signature` header is omitted; also hashes `JSON.stringify(req.body)` instead of raw body | `backend/controllers/payment.controller.js:69-79` |
| **CRITICAL** | `verifyPaymentSignature` returns `true` whenever `RAZORPAY_KEY_SECRET` is missing or contains `"placeholder"` | `backend/services/razorpayService.js:51-54` |
| **HIGH** | `requestPayout` returns a mock `PROCESSING` response without persisting a payout record or deducting prior payouts (unlimited repeat payout requests) | `backend/controllers/shopOwner.controller.js:932-967` |
| **HIGH** | `processRefund` marks orders `REFUNDED` in DB without calling Razorpay Refunds API or validating `payment_status === "PAID"`, amount bounds, or transactions | `backend/controllers/admin.controller.js:474-511` |
| **HIGH** | `POST /api/auth/verify-otp` has **no** rate limiter (`otpLimiter` only applied to `/send-otp`), enabling 6-digit OTP brute-force attempts | `backend/routes/auth.routes.js:8` |
| **MEDIUM** | Hardcoded fallback JWT secrets in auth middleware, auth controller, and socket handler | `backend/middleware/auth.middleware.js:19,48`, `auth.controller.js:9-10`, `sockets/socketHandler.js:39` |
| **MEDIUM** | Public `POST /api/auth/register` permits self-assigning `SHOP_OWNER` or `DELIVERY_PARTNER` roles without creating `Shop`/`DeliveryPartner` records | `backend/controllers/auth.controller.js:212` |
| **MEDIUM** | React Rules of Hooks violation (early return before `useAuth`/`useState`/`useEffect`) & pre-filled default credentials in portal layouts | `frontend/src/app/shop-owner/layout.jsx:29-48`, `delivery/layout.jsx:28-40`, `admin/layout.jsx:39-40` |

---

## 4. Recommended Immediate Action
Do **not** accept live online payments in production until the webhook signature bypass (`payment.controller.js`), placeholder signature fallback (`razorpayService.js`), refund gateway integration (`admin.controller.js`), payout persistence (`shopOwner.controller.js`), and `/verify-otp` rate limiting (`auth.routes.js`) are remediated and re-tested.
