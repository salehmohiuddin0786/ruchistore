# RUCHI STORE — HYBRID B2B + B2C API SPECIFICATION

## 1. Existing Endpoints (Preserved for Backward Compatibility)
- `/api/auth`: `POST /send-otp`, `POST /verify-otp` (`otpLimiter`), `POST /login`, `POST /register` (CUSTOMER-only), `POST /register-shop`, `POST /register-delivery`, `POST /google`, `POST /facebook`, `GET /me`, `POST /logout`
- `/api/shops`, `/api/products`, `/api/categories`, `/api/search`, `/api/cart`, `/api/coupons`, `/api/addresses`, `/api/reviews`, `/api/favorites`, `/api/notifications`, `/api/support`
- `/api/orders`: `POST /` (COD-only when `ENABLE_ONLINE_PAYMENTS !== "true"`), `GET /`, `GET /:id`, `POST /:id/cancel`
- `/api/payments`: `POST /verify` (`protect`), `POST /webhook` (raw-body HMAC verified)
- `/api/shop-owner/*`, `/api/delivery/*`, `/api/admin/*`

---

## 2. New Hybrid B2B + B2C Endpoints (Planned)

### A. Centralized Inventory (`/api/inventory`)
- `GET /api/inventory/shop` (`SHOP_OWNER`, `ADMIN`): Returns shop's `SHOP_OWNED` and `RUCHI_SUPPLIED` balances separately (`physical`, `reserved`, `damaged`, `available`).
- `POST /api/inventory/adjust` (`SHOP_OWNER` for own `SHOP_OWNED`, `WAREHOUSE_STAFF`/`ADMIN` for warehouse): Records validated adjustment + `stock_movements` ledger entry (direct quantity overwrite forbidden).
- `GET /api/inventory/movements` (`SHOP_OWNER`, `WAREHOUSE_STAFF`, `ADMIN`): Paginated immutable movement ledger filtered by shop/warehouse/product.

### B. Wholesale Catalogue & Cart (`/api/wholesale`)
- `GET /api/wholesale/products` (`SHOP_OWNER`, `ADMIN` **ONLY — 403 for `CUSTOMER`**): Wholesale catalogue with MOQ, price slabs, and shop-specific negotiated pricing.
- `GET /api/wholesale/products/:id` (`SHOP_OWNER`, `ADMIN`): Slab breakdown & warehouse availability.
- `GET /api/wholesale/cart`, `POST /api/wholesale/cart/items`, `PATCH /api/wholesale/cart/items/:id`, `DELETE /api/wholesale/cart/items/:id` (`SHOP_OWNER`).

### C. B2B Purchase Orders (`/api/purchase-orders`)
- `POST /api/purchase-orders` (`SHOP_OWNER`): Server-side MOQ/MOV, slab pricing, bulk discount, GST, shipping, and credit limit validation; creates `DRAFT` or `SUBMITTED` PO.
- `GET /api/purchase-orders` (`SHOP_OWNER` scoped to `shop_id`; `ADMIN`/`WAREHOUSE_STAFF` all).
- `GET /api/purchase-orders/:id` (strict `shop_id` ownership check).
- `POST /api/purchase-orders/:id/reorder` (`SHOP_OWNER`): Clones previous PO items into active B2B cart with current live pricing/stock.
- `PATCH /api/purchase-orders/:id/status` (`ADMIN`, `WAREHOUSE_STAFF`, `SHOP_OWNER` per B2B state machine).
- `POST /api/purchase-orders/:id/confirm-receipt` (`SHOP_OWNER`): Confirms goods received and triggers warehouse-to-shop `RUCHI_SUPPLIED` `STOCK_IN`.

### D. Warehouse & Suppliers (`/api/warehouse`, `/api/suppliers`)
- `GET /api/warehouse/dashboard`, `GET /api/warehouse/pick-lists`, `POST /api/warehouse/pick-lists/:poId/pack`, `POST /api/warehouse/dispatch`, `POST /api/warehouse/pickup-verify` (`WAREHOUSE_STAFF`, `ADMIN`).
- `POST /api/warehouse/goods-receipts` (`WAREHOUSE_STAFF`, `ADMIN`): Inbound supplier stock-in + damaged inspection.
- `GET/POST/PATCH /api/suppliers`, `POST /api/suppliers/purchase-orders` (`ADMIN`, `WAREHOUSE_STAFF`).

### E. Invoices, Settlements, Credit & Reports (`/api/invoices`, `/api/settlements`, `/api/reports`)
- `GET /api/invoices/:type/:id/pdf` (`CUSTOMER` own B2C, `SHOP_OWNER` own B2B, `ADMIN`/`FINANCE_ADMIN` all).
- `GET /api/settlements`, `POST /api/settlements/:id/approve` (`FINANCE_ADMIN`, `ADMIN`).
- `GET /api/reports/pnl` (`ADMIN`, `FINANCE_ADMIN`): Separate Gross Sales, Discounts, Tax, Refunds, COGS, Commissions, Delivery Expenses, Gross Margin, Net Profit.
