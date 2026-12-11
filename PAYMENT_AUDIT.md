# RUCHI STORE — PAYMENT & FINANCIAL INTEGRITY AUDIT

## 1. Pricing & Order Creation (`backend/services/pricingService.js`, `controllers/order.controller.js`)
- **Strengths:**
  - Server-authoritative pricing (`calculateOrderPricing`) ignores client-submitted prices/totals and computes item totals, discounts, 5% GST, ₹299 free delivery threshold, and coupon deductions in **integer paise** (`utils/money.js`).
  - `tests/run-tests.js` verified floating-point precision, delivery fee threshold, and coupon calculations (Tests 1–4 passed).
  - Order creation (`order.controller.js:156-333`) executes inside a single `sequelize.transaction()` with `transaction.LOCK.UPDATE` inventory reservation.

---

## 2. Critical & High Payment Vulnerabilities

### PAY-01 [CRITICAL]: Razorpay Webhook Verification Bypass & Raw Body Mismatch
- **File:** `backend/controllers/payment.controller.js:69-79`
- **Issue 1 (Bypass):** Verification only runs `if (webhookSecret && signature)`. If an attacker sends `POST /api/payments/webhook` **without** the `x-razorpay-signature` header (or if `RAZORPAY_WEBHOOK_SECRET` is unset), signature verification is skipped and a forged `payment.captured` payload marks the target order `PAID`.
- **Issue 2 (Body Hashing):** Computes HMAC over `JSON.stringify(req.body)` instead of the raw request bytes, which does not match Razorpay's raw-body HMAC specification if whitespace/key ordering differs.
- **Fix:** Capture raw body buffer via `express.raw({ type: "application/json" })` on `/api/payments/webhook`, fail closed (`400`/`500`) if `RAZORPAY_WEBHOOK_SECRET` or `x-razorpay-signature` is missing, and use `crypto.timingSafeEqual`.

### PAY-02 [CRITICAL]: `verifyPaymentSignature` Returns `true` on Missing/Placeholder Secret
- **File:** `backend/services/razorpayService.js:51-54`
- **Code:** `if (!keySecret || keySecret.includes("placeholder")) { return true; }`
- **Impact:** If production starts with a placeholder or empty `RAZORPAY_KEY_SECRET`, **any** forged signature passes `POST /api/payments/verify`.
- **Fix:** Fail closed (`return false` or throw configuration error) unless explicitly in a local mock/test mode guarded by `NODE_ENV !== "production"`.

### PAY-03 [HIGH]: Admin `processRefund` Does Not Call Razorpay & Lacks Bounds Checks
- **File:** `backend/controllers/admin.controller.js:474-511`
- **Impact:** Marks `Refund` as `PROCESSED` and `Order` as `REFUNDED` in MySQL without initiating an actual refund via `razorpay.payments.refund(...)`, without verifying `order.payment_status === "PAID"`, without checking `refundAmount <= order.total_amount - previouslyRefunded`, and without a DB transaction.

### PAY-04 [HIGH]: Shop Owner `requestPayout` Is Non-Persistent
- **File:** `backend/controllers/shopOwner.controller.js:932-967`
- **Impact:** Returns a mock `PROCESSING` payout reference on every call without persisting a payout ledger row or subtracting already-requested/settled payouts.
