# RUCHI STORE — DATABASE AUDIT (`ruchi_store` MySQL)

## 1. Schema Inspection Summary (Verified Read-Only)
- **Database:** `ruchi_store` (MySQL on `127.0.0.1:3306`)
- **Total Tables:** **33**
- **Total Foreign Keys:** **43**
- **Total Indexes:** **112**
- **ORM:** Sequelize `6.37.5` (`mysql2@3.12.0`)

---

## 2. Data Types & Precision Review
- **Monetary Columns:** All pricing, tax, discount, order total, payment, and refund columns use exact `DECIMAL` types (no floating-point `FLOAT`/`DOUBLE` money columns).
- **`FLOAT` Columns Identified (4 total, all non-monetary):**
  1. `delivery_locations.accuracy`
  2. `delivery_locations.heading`
  3. `delivery_locations.speed`
  4. `shops.delivery_radius`
  *(Acceptable for GPS telemetry and radius approximation, though `DECIMAL(10,2)` is optional for consistency.)*

---

## 3. Concurrency, Transactions & Missing Schema Elements
1. **Strengths:**
   - `backend/services/inventoryService.js` uses `transaction.LOCK.UPDATE` for atomic stock reservation and records every delta in `inventory_transactions`.
   - `backend/controllers/order.controller.js` wraps order creation, items, status history, coupon usage, payment initialization, and cart clearing inside a single `sequelize.transaction()`.
2. **Schema & Transaction Gaps:**
   - **Missing Shop Payout Persistence:** `shopOwner.controller.js:932-967` (`requestPayout`) does not persist payout requests to a `shop_payouts` table or track settled vs. available earnings. A dedicated `shop_payouts` (or `payouts`) table with `shop_id`, `amount`, `status`, `reference_id`, `created_at` and transactional balance locking is required.
   - **Refund Guard & Transaction Gap:** `admin.controller.js:474-511` (`processRefund`) creates a `Refund` row and updates `Order` in separate un-transacted queries without checking prior refunds (`SUM(refunds.amount)` vs `order.total_amount`) or `order.payment_status === "PAID"`.
   - **Schema Management:** Sync currently relies on `sequelize.sync()` rather than versioned `sequelize-cli` / SQL migrations, increasing deployment drift risk across environments.
