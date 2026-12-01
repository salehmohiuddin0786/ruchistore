# RUCHI BAZAAR — ENTERPRISE DATABASE AUDIT REPORT
**Database System:** MySQL 8.0+ / MariaDB via Sequelize ORM  
**Target Schema:** `ruchi_bazaar`  
**Host & Port:** `localhost:3306`  
**Audit Mode:** Read-Only Schema Inspection, Referential Integrity Diagnostics, Query Pattern Analysis  
**Overall Database Score:** **64 / 100**

---

## 1. Executive Summary
The `ruchi_bazaar` relational database comprises 17 tables managing users, multi-tenant restaurants, dishes, orders, financial ledgers, and delivery operations. The schema incorporates foreign key constraints across several core relationships, and basic transactional isolation is utilized during order creation.

However, critical architectural concerns exist:
1. **Financial Columns use `FLOAT` instead of `DECIMAL`**: Prone to floating-point representation and rounding drift across billing and settlements.
2. **Missing Indexes on Query Hotpaths**: Columns such as `status`, `deliveryStatus`, and `createdAt` lack indexes, causing sequential full table scans.
3. **Foreign Key Misalignment in Delivery Assignment**: `orders.deliveryPartnerId` references `deliverypartners.id`, while the backend code attempts to write `users.id` into the column.
4. **Data Redundancy between `users` and `deliverypartners`**: Status and delivery counters exist in two tables with no automated database triggers or transaction consistency.
5. **Connection Pool Bottleneck**: Hardcoded to `max: 10` connections, creating contention under concurrent multi-portal loads.

---

## 2. Database Inventory & Record Counts

| Table Name | Primary Key | Total Records | Purpose & Lifecycle | Key Foreign Keys |
|---|---|---|---|---|
| `users` | `id` (INT Auto) | 70 | Customer, partner, admin identities | None |
| `restaurants` | `id` (INT Auto) | 35 | Vendor profiles, addresses, commission | `ownerId -> users.id` |
| `dishes` | `id` (INT Auto) | 17 | Menu catalogue, pricing, availability | `restaurantId -> restaurants.id` |
| `orders` | `id` (INT Auto) | 32 | Customer orders, statuses, financials | `userId -> users.id`, `restaurantId -> restaurants.id`, `deliveryPartnerId -> deliverypartners.id` |
| `orderitems` | `id` (INT Auto) | 32 | Line items, snapshots of price/quantity | `orderId -> orders.id`, `dishId -> dishes.id` |
| `deliverypartners` | `id` (INT Auto) | 0 | Fleet rider KYC, vehicle, bank details | None (loosely linked by phone/email) |
| `earnings` | `id` (INT Auto) | 30 | Double-entry commission & payout ledger | `orderId -> orders.id`, `restaurantId -> restaurants.id` |
| `payments` | `id` (INT Auto) | 32 | Payment transaction statuses & totals | `orderId -> orders.id` |
| `payouts` | `id` (INT Auto) | 12 | Restaurant settlement disbursement records | `restaurantId -> restaurants.id` |
| `carts` | `id` (INT Auto) | 0 | Ephemeral user shopping carts | `dishId -> dishes.id` |
| `offers` | `id` (INT Auto) | 0 | Discount coupons, percentage, limits | `restaurantId -> restaurants.id` |
| `auditlogs` | `id` (INT Auto) | 39 | Administrative action history & audit trail | None |
| `useraddresses` | `id` (INT Auto) | 30 | Customer saved delivery addresses & GPS | `userId -> users.id` |
| `reviews` | `id` (INT Auto) | 0 | Dish and restaurant customer feedback | `userId -> users.id`, `restaurantId -> restaurants.id` |
| `banners` | `id` (INT Auto) | 0 | Promotional banners & carousel items | None |
| `support_conversations` | `id` (INT Auto) | 0 | Customer support chat threads | `userId -> users.id` |
| `support_messages` | `id` (INT Auto) | 0 | Messages within support threads | `conversationId -> support_conversations.id` |

---

## 3. Structural & Schema Defects

### DB-001: Floating-Point Representation for Financial Columns (P1 - High)
- **Table:** `orders` and `earnings`
- **Affected Columns:**
  - `orders.originalAmount` (`FLOAT`)
  - `orders.subtotal` (`FLOAT`)
  - `orders.taxAmount` (`FLOAT`)
  - `orders.deliveryFee` (`FLOAT`)
  - `orders.platformFee` (`FLOAT`)
  - `orders.totalAmount` (`FLOAT`)
  - `orders.discount` (`FLOAT`)
  - `orders.restaurantEarning` (`FLOAT`)
  - `orders.platformCommission` (`FLOAT`)
  - `orders.deliveryEarning` (`FLOAT`)
  - `earnings.grossFoodSales` (`FLOAT`)
  - `earnings.restaurantEarning` (`FLOAT`)
  - `earnings.platformCommission` (`FLOAT`)
- **Root Cause:** Sequelize model definitions use `type: DataTypes.FLOAT`. In MySQL, `FLOAT` represents IEEE-754 32-bit single-precision floating point numbers.
- **Risk:** Inherent binary rounding inaccuracies (e.g. `199.99` represented as `199.99000549...`). Over thousands of orders, commission reconciliations and GST tax audits will experience cumulative rounding errors.
- **Remediation:** Migrate all financial, tax, and currency columns to `DECIMAL(12, 2)` or store values as integer currency units (paise).

---

### DB-002: Foreign Key Constraint Conflict on `deliveryPartnerId` (P0 - Critical)
- **Table:** `orders`
- **Constraint:** `orders_ibfk_3` (`orders.deliveryPartnerId` -> `deliverypartners.id`)
- **Defect:**
  In MySQL, `orders.deliveryPartnerId` enforces a foreign key referencing `deliverypartners.id`. However, in `services/deliveryAssignment.service.js` (lines 78–83), candidate riders are queried from the `users` table:
  ```javascript
  const partners = await User.findAll({ where: { role: { [Op.in]: ["delivery", "partner"] } } });
  order.deliveryPartnerId = candidate.partner.id; // User.id!
  ```
  Because `users.id` and `deliverypartners.id` are separate auto-increment sequences, inserting `User.id` into `orders.deliveryPartnerId` will fail with an `ER_NO_REFERENCED_ROW_2` foreign key constraint violation whenever the ID does not exist in `deliverypartners`!
- **Evidence:** `deliverypartners` currently contains **0 rows**, whereas `users` contains 70 rows. Any automated assignment fails if foreign key checks are enforced.
- **Remediation:**
  1. Add an explicit `userId` foreign key on `deliverypartners` table: `deliverypartners.userId -> users.id`.
  2. Decide whether `orders.deliveryPartnerId` references `deliverypartners.id` or `users.id`, and align both the database constraint and the Sequelize assignment code.

---

### DB-003: Missing Compound Indexes on Query Hotpaths (P2 - Medium)
- **Table:** `orders`
- **Current Indexes:**
  - `PRIMARY` (`id`)
  - `restaurantId` (`restaurantId`)
  - `userId` (`userId`)
  - `deliveryPartnerId` (`deliveryPartnerId`)
- **Missing Indexes:**
  - `orders (userId, createdAt DESC)` — Used on every customer order history load (`getUserOrders`).
  - `orders (restaurantId, status, createdAt DESC)` — Used on every merchant dashboard filter.
  - `orders (deliveryPartnerId, deliveryStatus)` — Used by active delivery rider queues.
  - `orders (status, createdAt)` — Used by platform-wide administrative monitoring.
- **Impact:** MySQL is forced to perform filesorts (`Using filesort`) and sequential row scans to sort by `createdAt DESC`.
- **Remediation:** Add compound composite indexes in migration:
  ```sql
  ALTER TABLE orders ADD INDEX idx_orders_user_created (userId, createdAt DESC);
  ALTER TABLE orders ADD INDEX idx_orders_rest_status (restaurantId, status, createdAt DESC);
  ALTER TABLE orders ADD INDEX idx_orders_delivery_status (deliveryPartnerId, deliveryStatus);
  ```

---

### DB-004: Dual-Table Data Duplication Without Synchronization (P2 - Medium)
- **Tables:** `users` and `deliverypartners`
- **Duplicated Attributes:**
  - `isAvailable` (BOOLEAN)
  - `isActive` (BOOLEAN)
  - `rating` (FLOAT)
  - `totalDeliveries` (INTEGER)
  - `currentLat`, `currentLng` (FLOAT)
- **Defect:**
  Both tables store live availability and metrics. In `delivery.controller.js` (lines 359–369), the code attempts manual updates across both tables:
  ```javascript
  req.user.totalDeliveries += 1;
  await req.user.save();
  if (partner) {
    partner.totalDeliveries += 1;
    await partner.save();
  }
  ```
  If an exception occurs between the two saves, or if an admin toggles status in only one portal, the two tables immediately desynchronize.
- **Remediation:**
  Normalize rider operational metrics so that `deliverypartners` is the authoritative single source of truth for rider telemetry and performance.

---

### DB-005: Unencrypted Plaintext Storage of Identity & Financial PII (P1 - High)
- **Table:** `deliverypartners`
- **Columns:** `aadhaarNumber`, `panNumber`, `voterId`, `bankAccountNumber`, `ifscCode`, `drivingLicenseNumber`
- **Defect:** Stored as plain text `VARCHAR` without column-level encryption or hashing.
- **Remediation:** Apply AES-256 field encryption using application-level hooks or MySQL transparent data encryption (TDE). Mask Aadhaar to last 4 digits in all application views.

---

## 4. Connection Pool & Operational Settings

- **Max Connections:** 10
- **Min Connections:** 0
- **Acquire Timeout:** 30,000 ms
- **Idle Timeout:** 10,000 ms
- **Dialect:** MySQL (via `mysql2`)
- **Assessment:**
  A maximum of 10 connections is inadequate for handling 4 distinct Next.js frontend applications plus background socket broadcasts. Under peak concurrent bursts (e.g. lunch/dinner rushes), requests will queue waiting for pooled connections, resulting in HTTP 504 Gateway Timeouts.
  **Recommendation:** Increase pool to `max: 50, min: 5` and ensure MySQL server `max_connections` is configured to >= 200 in `my.cnf`.
