# RUCHI STORE — EXISTING VS REQUIRED FEATURES MATRIX

| Domain | Feature | Current Status | Required Action |
|---|---|---|---|
| **B2C Marketplace** | Storefront, search, categories, cart, checkout (COD), tracking | **Exists** | Preserve & extend checkout/fulfilment for dual-source stock |
| **B2C Marketplace** | Dual-source fulfilment (`SHOP_OWNED` + `RUCHI_SUPPLIED` per item) | **Missing** | Add source allocation & cost tracking in `order_items` + `inventory_balances` |
| **B2B Wholesale** | Wholesale catalogue, MOQ, MOV, price slabs, shop-specific pricing | **Missing** | New `wholesale_prices`, `price_tiers`, `shop_pricing_overrides` + `/api/wholesale` |
| **B2B Wholesale** | B2B Cart, Purchase Orders (18-status lifecycle), Reorder | **Missing** | New `purchase_orders`, `purchase_order_items`, `b2b_carts` + `/api/purchase-orders` |
| **B2B Delivery/Pickup** | Ruchi Store B2B dispatch vs Shop Owner warehouse pickup | **Missing** | New `b2b_deliveries` / pickup scheduling & OTP/verification flow |
| **Inventory** | Shop-owned atomic stock reservation & ledger | **Exists** | Generalize to `inventory_balances` + immutable `stock_movements` |
| **Inventory** | Warehouse stock, `RUCHI_SUPPLIED` shop stock, batch/expiry, damaged qty | **Missing** | Add `owner_type`, `stock_source`, `warehouse_id`, `damaged_qty`, `batch_no`, `expiry_date` |
| **Warehouse Portal** | Staff role (`WAREHOUSE_STAFF`), receiving, picking, packing, dispatch, returns | **Missing** | Add `WAREHOUSE_STAFF` role, `/api/warehouse/*`, `/warehouse/*` Next.js portal |
| **Suppliers** | Supplier directory, supplier POs, Goods Receipt Notes (GRN) | **Missing** | New `suppliers`, `supplier_purchase_orders`, `goods_receipts` + `/api/suppliers` |
| **Finance & Invoices** | Tax invoices (B2B/B2C), credit accounts, credit notes, COGS & Net Profit | **Missing** | New `invoices`, `credit_accounts`, `credit_transactions`, `audit_logs` + `/api/invoices`, `/api/reports` |
| **Shop Settlements** | `ShopPayout` request persistence & earnings calculation | **Exists (Basic)** | Extend with Admin settlement approval/disbursement & B2B credit offset |
| **Admin Portal** | 11 existing B2C admin pages | **Exists** | Add B2B POs, Warehouse, Suppliers, Wholesale Pricing, Invoices, Audit Logs, Staff RBAC |
| **Shop Owner Portal** | 12 existing B2C shop pages | **Exists** | Add clearly separated B2B Wholesale tabs (Catalogue, Cart, POs, Invoices, Dual Inventory) |
| **Delivery Portal** | B2C dispatch, 30s offer, GPS, OTP, earnings (`6` pages) | **Exists** | Keep strictly separated from B2B warehouse dispatch |
| **Notifications** | `notifications` + `device_tokens` + Socket.IO | **Exists** | Add B2B PO, pickup, dispatch, payment & credit reminder templates |
