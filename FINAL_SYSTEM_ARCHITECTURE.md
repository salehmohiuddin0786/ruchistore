# RUCHI STORE — FINAL HYBRID B2B + B2C SYSTEM ARCHITECTURE

## 1. High-Level Architecture
The platform retains its modular Express + Sequelize + MySQL backend and Next.js App Router frontend, evolving into a dual-channel architecture:

```
                         ┌───────────────────────────────────────────┐
                         │         Next.js 15 Frontend (:4007)       │
                         ├──────────┬──────────┬──────────┬──────────┤
                         │ Customer │Shop Owner│ Delivery │Warehouse │
                         │ (B2C)    │(B2C+B2B) │ (B2C)    │& Admin   │
                         └────┬─────┴────┬─────┴────┬─────┴────┬─────┘
                              │          │          │          │
                              ▼          ▼          ▼          ▼
                         ┌───────────────────────────────────────────┐
                         │   Express API & Socket.IO Server (:7002)  │
                         ├───────────────────────────────────────────┤
                         │  Auth/RBAC • Rate Limits • Audit Logger   │
                         ├─────────────┬──────────────┬──────────────┤
                         │ B2C Retail  │ B2B Wholesale│ Warehouse &  │
                         │ Engine      │ PO Engine    │ Stock Ledger │
                         ├─────────────┴──────────────┴──────────────┤
                         │ Unified Pricing, Tax, Invoice & Settlement│
                         └─────────────────────┬─────────────────────┘
                                               │
                                               ▼
                         ┌───────────────────────────────────────────┐
                         │       MySQL 8 (`ruchi_store` Schema)      │
                         │  Row-Locked Transactions & Immutable Logs │
                         └───────────────────────────────────────────┘
```

---

## 2. Role & Access Isolation Matrix
| Role | B2C Storefront | Shop B2C Ops | Shop B2B Buying | Delivery App | Warehouse Ops | Admin & Finance |
|---|---|---|---|---|---|---|
| `CUSTOMER` | Full (Retail prices only) | Denied | **Strictly Denied** | Denied | Denied | Denied |
| `SHOP_OWNER` | View | Own Shop Only | Own Shop Only | Denied | Denied | Denied |
| `DELIVERY_PARTNER` | View | Denied | Denied | Assigned B2C Only | Denied | Denied |
| `WAREHOUSE_STAFF` | Denied | Denied | Denied | Denied | Assigned Warehouse | Denied |
| `FINANCE_ADMIN` | Denied | Denied | View B2B Invoices | Denied | View Valuation | Finance, Refunds, Settlements |
| `ADMIN` | Full | Full | Full | Full | Full | Full |

---

## 3. Dual-Source B2C Inventory Allocation Flow
1. **Inventory Ownership:**
   - `WAREHOUSE` (`owner_type = 'WAREHOUSE'`, `stock_source = 'WAREHOUSE'`): Owned by Ruchi Store at a warehouse.
   - `SHOP_OWNED` (`owner_type = 'SHOP'`, `stock_source = 'SHOP_OWNED'`): Purchased/managed directly by the shop owner.
   - `RUCHI_SUPPLIED` (`owner_type = 'SHOP'`, `stock_source = 'RUCHI_SUPPLIED'`): Supplied by Ruchi Store via a fulfilled B2B Purchase Order and held at the shop.
2. **Available Formula:** `available_qty = physical_qty - reserved_qty - damaged_qty` (enforced inside `sequelize.transaction()` with `LOCK.UPDATE`).
3. **B2C Fulfilment Allocation:** When a customer orders `qty` of a product, the backend allocates from `SHOP_OWNED` and/or `RUCHI_SUPPLIED` balances (configurable priority: e.g., `SHOP_OWNED` first, then `RUCHI_SUPPLIED`, or split across both) and records exact `order_item_allocations` (`source_type`, `quantity`, `unit_cost`) so COGS and shop settlement are always exact.
4. **Stock Transfer Rule (Warehouse → Shop):** When a B2B Purchase Order is dispatched, warehouse stock records a `STOCK_OUT` movement. The receiving shop's `RUCHI_SUPPLIED` balance only increases (`STOCK_IN`) upon explicit **receipt confirmation**—never duplicating physical stock.

---

## 4. B2B Wholesale Order Lifecycle (18 States)
`DRAFT` → `SUBMITTED` → `UNDER_REVIEW` → `CONFIRMED` → `PAYMENT_PENDING` / `PAID` (or `CREDIT_APPROVED`) → `PICKING` → `PACKED` → (`READY_FOR_DISPATCH` → `IN_TRANSIT` → `DELIVERED` **OR** `READY_FOR_PICKUP` → `COLLECTED`) → `COMPLETED` (with `PARTIALLY_FULFILLED`, `CANCELLED`, `RETURN_REQUESTED`, `RETURNED` branches enforced by a dedicated `b2bOrderStateMachine.js`).
