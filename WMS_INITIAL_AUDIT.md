# RUCHI STORE — SINGLE-CENTRAL-WAREHOUSE (WMS) INITIAL AUDIT REPORT

**Stage 1 Audit Mode:** Read-only inspection of existing repository & `ruchi_store` MySQL database.  
**Confirmed Business Decisions:**
- **ONE Central Warehouse** (internal zones, racks, shelves, bins — no multi-warehouse feature).
- **Manual Inventory Entry** (no barcode/QR hardware required).
- **Stock Adjustment Approval:** **WAREHOUSE_MANAGER** only (Warehouse Staff cannot self-approve).
- **Hybrid B2B + B2C:** Distinct B2B wholesale POs vs B2C shop replenishment; Ruchi-supplied stock retains Ruchi ownership until authorized transfer.

---

## 1. Existing Implementation (Reused)
- **Auth & Roles (`backend/models/User.js`, `middleware/auth.middleware.js`):**
  - Existing `User.role` ENUM: `CUSTOMER`, `SHOP_OWNER`, `DELIVERY_PARTNER`, `WAREHOUSE_STAFF`, `FINANCE_ADMIN`, `ADMIN`.
  - Existing `/api/auth/demo-login` supports `WAREHOUSE_STAFF` (`demo.warehouse@ruchistore.local`).
- **Warehouse & Inventory Tables (`ruchi_store`, `55` tables):**
  - `warehouses` (`0` rows currently — central warehouse needs idempotent default seed!)
  - `inventory_balances` (`129` `SHOP_OWNED` rows backfilled; `0` `WAREHOUSE` rows yet), `stock_movements`, `order_item_allocations`
  - `suppliers`, `supplier_purchase_orders`, `goods_receipts`, `goods_receipt_items`
  - `purchase_orders`, `purchase_order_items`, `purchase_order_status_histories`, `b2b_deliveries`
- **Existing Warehouse APIs & UI:**
  - `backend/controllers/warehouse.controller.js` (`getDashboard`, `createGoodsReceipt`, `packPurchaseOrder`, `dispatchPurchaseOrder`, `verifyWarehousePickup`)
  - `backend/controllers/inventory.controller.js` (`getShopInventory`, `adjustInventory`, `getMovements`)
  - `frontend/src/app/warehouse/`: `layout.jsx`, `dashboard/page.jsx`, `receiving/page.jsx`, `inventory/page.jsx`, `returns/page.jsx`.

---

## 2. Missing Functionality & Gaps Identified
1. **Missing `WAREHOUSE_MANAGER` Role & Demo Access:**
   - `User.role` ENUM does not include `WAREHOUSE_MANAGER` yet; no separation between Warehouse Staff (submit adjustment, execute tasks) and Warehouse Manager (approve/reject adjustments, assign tasks, manage locations).
2. **No Default Central Warehouse Seeded (`warehouses` = `0` rows):**
   - `/warehouse/receiving` and `/warehouse/dashboard` need a single central warehouse record (`RUCHI-CENTRAL-WH-01`) to function out of the box.
3. **Missing Internal Warehouse Locations:**
   - No `warehouse_locations` model (zone, rack, shelf, bin, code, capacity) or `location_id` reference on `inventory_balances`.
4. **Missing Stock Adjustment Approval Workflow:**
   - Currently `POST /api/inventory/adjust` directly mutates warehouse stock without requiring a `StockAdjustmentRequest` (`PENDING` → `APPROVED`/`REJECTED` by `WAREHOUSE_MANAGER`, blocking self-approval).
5. **Missing B2C Stock Replenishment Distinction:**
   - `purchase_orders` lacks an `order_type` (`B2B_WHOLESALE` vs `B2C_REPLENISHMENT`) so shops can submit B2C replenishment requests separately from wholesale POs.
6. **Missing Dedicated Picking, Packing Station, Staff Tasks, Return Inspection & Quarantine:**
   - No dedicated `warehouse_tasks` (staff assignment), `warehouse_packages` (package IDs, weight, packing slip), or `return_inspections` (`RESELLABLE`, `DAMAGED`, `EXPIRED`, `QUARANTINED`, `INSPECTION_REQUIRED`) with `quarantined_qty` isolation.
7. **Missing Warehouse Reports, Audit History & Settings Views:**
   - Needs dedicated WMS views for Locations, Picking, Packing Station, B2C Replenishment, Damaged/Expired/Quarantined Stock, Stock Adjustment Approvals, Reports (CSV), Staff Tasks, and Central Warehouse Settings.

---

## 3. Required Backend & Frontend Changes
- **Backend (Additive Migration `005_wms_central_warehouse.js`):**
  - Extend `users.role` ENUM with `WAREHOUSE_MANAGER`; add `quarantined_qty` & `location_id` to `inventory_balances`; add `order_type` (`B2B_WHOLESALE` | `B2C_REPLENISHMENT`) to `purchase_orders`.
  - Add models: `WarehouseLocation`, `StockAdjustmentRequest`, `WarehousePackage`, `WarehouseTask`, `ReturnInspection`.
  - Seed 1 default Central Warehouse (`RUCHI-CENTRAL-WH-01`) idempotently.
  - Enforce strict RBAC: `WAREHOUSE_STAFF` cannot approve/reject `StockAdjustmentRequest` or approve their own request (`403` on backend).
- **Frontend (`frontend/src/app/warehouse/*` + `/shop-owner/replenishment` + `/login`):**
  - Upgrade `/warehouse/*` sidebar and pages using `#DC2626` red + `#fffaf8` off-white branding, loading/empty/error states, and real backend data.
  - Add `WAREHOUSE_MANAGER` to `GET /api/auth/demo-roles` & `POST /api/auth/demo-login`.

---

## 4. Security, Migration Risks & Testing Plan
- **Migration Risk:** Low — all schema changes are additive (`up`/`down` reversible, `mysqldump` recommended before running on production). Existing `129` `SHOP_OWNED` balances and all customer/shop/order/payment rows remain untouched.
- **Testing Plan:** Verify all **27** required test cases (staff vs manager login, self-approval block, GRN partial/damaged/duplicate prevention, available qty excluding damaged/expired/quarantined, B2B vs B2C replenishment, picking/packing/dispatch/pickup, return inspection, audit history, and existing B2C regressions).
