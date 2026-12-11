# RUCHI STORE — HYBRID B2B + B2C TESTING STRATEGY

**Baseline Automated Suite:** `backend/tests/run-tests.js` currently passes **8/8 unit tests** (money precision, B2C pricing, state machine, Razorpay signature & webhook fail-closed).

---

## 1. B2C Test Scenarios (8 Required)
1. Order fulfilled 100% from `SHOP_OWNED` inventory (allocation & COGS recorded).
2. Order fulfilled 100% from `RUCHI_SUPPLIED` inventory (allocation & COGS recorded).
3. Mixed-cart order consuming both `SHOP_OWNED` and `RUCHI_SUPPLIED` balances.
4. Shop accepts (`CONFIRMED`) → packs (`PACKING`) → ready (`READY_FOR_PICKUP`).
5. Delivery partner assignment, pickup verification, delivery OTP, and `DELIVERED` stock deduction.
6. Customer cancellation before dispatch releases reserved stock back to `available_qty`.
7. Cancelled-after-reject / expired reservations restore exact `reserved_qty` and write `RELEASED` movement.
8. Concurrent checkout race test (`Promise.all` on 2+ simultaneous orders for last 1 unit) proves zero overselling via `LOCK.UPDATE`.

---

## 2. B2B Test Scenarios (10 Required)
1. `SHOP_OWNER` browses `/api/wholesale/products` with MOQ & bulk slab pricing.
2. `SHOP_OWNER` places bulk PO; server validates MOQ, MOV, slabs, GST, and shipping.
3. `ADMIN` reviews and confirms PO (`SUBMITTED` → `CONFIRMED`).
4. Payment / approved credit transaction verified idempotently.
5. `WAREHOUSE_STAFF` picks & packs PO (`PICKING` → `PACKED`) with warehouse stock deduction.
6. `DELIVERY` mode: dispatch record created → `IN_TRANSIT` → `DELIVERED` → shop confirms receipt → `RUCHI_SUPPLIED` `STOCK_IN`.
7. `WAREHOUSE_PICKUP` mode: pickup slot/code verified → `COLLECTED` → `RUCHI_SUPPLIED` `STOCK_IN`.
8. Partial fulfilment (`PARTIALLY_FULFILLED`) adjusts remaining/backordered quantities accurately.
9. B2B Return & Refund/Credit Note adjusts `stock_movements` and `credit_accounts`.
10. Tax Invoice generated with accurate GST, subtotal, discounts, and unique invoice number.

---

## 3. Security Test Scenarios (6 Required)
1. **Cross-Shop IDOR:** Shop A receives `403/404` on Shop B's inventory, B2B POs, invoices, and payouts.
2. **Role Isolation:** `CUSTOMER` receives `403` on `/api/admin/*`, `/api/wholesale/*`, `/api/warehouse/*`.
3. **Price/Status Tampering:** Client-supplied prices, discounts, or `payment_status: "PAID"` are ignored/rejected.
4. **Webhook/Payment Idempotency:** Duplicate webhook/verify callbacks do not create duplicate `Payment` or `STOCK_IN` rows.
5. **Untracked Stock Block:** Direct stock quantity overwrites without `stock_movements` ledger are rejected.
6. **Secret & PII Redaction:** No passwords, OTPs, JWT secrets, or raw stack traces leak in responses or production logs.
