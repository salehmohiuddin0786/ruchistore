# RUCHI STORE — COMPLETE PROJECT AUDIT (HYBRID B2B + B2C BASELINE)

**Workspace:** `g:\Usama\Usama\ruchistore`  
**Audit Mode:** Read-Only Baseline Inspection for Hybrid B2B + B2C Evolution  
**Current Platform Scope:** B2C Quick-Commerce Retail Marketplace (COD-first active mode)

---

## 1. Verified Technology Stack
- **Backend (`backend/`):**
  - Runtime & Framework: Node.js + Express `4.21.2` (`server.js` on `PORT || 7002`)
  - ORM & Database: Sequelize `6.37.5` + `mysql2@3.12.0` against MySQL `ruchi_store`
  - Real-time & Integrations: Socket.IO `4.8.1`, Razorpay `2.9.8` (currently gated by `ENABLE_ONLINE_PAYMENTS`), Multer `2.5.0`, Helmet `8.3.0`, CORS `2.8.5`, `express-rate-limit@7.5.0`, `bcryptjs@3.0.2`, `jsonwebtoken@9.0.2`
- **Frontend (`frontend/`):**
  - Framework: Next.js `15.1.7` (App Router) + React `19.0.0` + Tailwind CSS v4 (`@tailwindcss/postcss`)
  - Libraries: Axios `1.7.9`, Socket.IO Client `4.8.4`, Framer Motion `12.4.7`, Lucide React `0.475.0`, `xlsx@^0.18.5` (lazy-loaded in `src/utils/spreadsheetParser.js`)
  - Branding (`frontend/src/app/globals.css`): Off-white surface (`#f8fafc`), white cards (`#ffffff`), slate foreground (`#0f172a`), red focus/brand accents (`#dc2626`), emerald/indigo portal accents.

---

## 2. Existing Application Modules
- **Backend Routes (`18` route modules mounted in `backend/app.js`):**
  - `/api/auth`, `/api/users` (`/api/user`), `/api/addresses`, `/api/shops`, `/api/categories`, `/api/products`, `/api/search`, `/api/cart`, `/api/coupons`, `/api/orders`, `/api/payments`, `/api/delivery`, `/api/shop-owner`, `/api/admin`, `/api/reviews`, `/api/favorites`, `/api/notifications`, `/api/support`.
- **Backend Services (`6` services + `1` socket + `1` job):**
  - `pricingService.js` (integer paise math via `utils/money.js`), `inventoryService.js` (row-locked `Inventory` + `InventoryTransaction`), `orderStateMachine.js`, `deliveryAssignment.service.js`, `razorpayService.js`, `smsService.js`, `sockets/socketHandler.js`, `jobs/assignmentJob.js`.
- **Frontend Portals (`56` pages across `frontend/src/app/`):**
  - **Customer Storefront:** Home, Shops, Shop Detail, Categories, Category Detail, Search, Product Detail, Cart, Checkout (COD active), Orders, Order Tracking, Addresses, Favorites, Offers, Notifications, Profile, Support, Policy pages.
  - **Admin Portal (`/admin/*` — 11 pages):** Dashboard, Orders, Shops, Delivery Partners, Users, Products, Categories, Payments, Commissions, Coupons, Support.
  - **Shop Owner Portal (`/shop-owner/*` — 12 pages):** Login, Dashboard, Orders, Products, Inventory, Categories, Coupons, Offers, Earnings, Shop Profile, Profile, Settings.
  - **Delivery Partner Portal (`/delivery/*` — 6 pages):** Login, Dashboard, Orders, Order Detail, Earnings, Profile.

---

## 3. Database Baseline (`ruchi_store` MySQL)
- **33 existing tables** (+ `ShopPayout` model `shop_payouts` defined in `backend/models/ShopPayout.js` awaiting `sync`/migration), **43 foreign keys**, **112 indexes**.
- **Key Domain Tables:**
  - `users` (`role` ENUM: `CUSTOMER`, `SHOP_OWNER`, `DELIVERY_PARTNER`, `ADMIN`)
  - `shops` (linked to `owner_id`, stores `commission_percentage`, `delivery_radius`, `is_open`)
  - `products` (currently `shop_id`-scoped retail products with `price`, `discount_price`, `stock_quantity`, `reserved_quantity`)
  - `inventory` (unique on `(product_id, shop_id)`, `stock_quantity`, `reserved_quantity`, `low_stock_threshold`)
  - `inventory_transactions` (`RESERVED`, `DEDUCTED`, `RELEASED`, `RESTOCKED`, `ADJUSTED`)
  - `orders`, `order_items`, `order_status_histories`, `payments`, `refunds`, `delivery_assignments`, `delivery_earnings`, `coupons`, `coupon_usages`, `notifications`, `support_tickets`.

---

## 4. Technical Debt & Architectural Constraints for B2B + B2C
1. **Single-Owner Inventory Model:** `inventory` is currently keyed only by `(product_id, shop_id)`, and `products` requires `shop_id NOT NULL`. It cannot yet represent Ruchi Store warehouse stock or separate `SHOP_OWNED` vs `RUCHI_SUPPLIED` stock at the same shop.
2. **Retail-Only Order & Item Schema:** `order_items` has no `inventory_source` or `cost_price` allocation fields, so COGS and dual-source B2C fulfilment cannot yet be tracked per line item.
3. **Missing B2B, Warehouse & Finance Entities:** No `warehouses`, `suppliers`, `wholesale_prices` / `price_tiers`, `purchase_orders` (B2B), `goods_receipts`, `invoices`, `credit_accounts`, or `audit_logs` tables exist yet.
4. **No `sequelize-cli` Migrations Yet:** Schema updates currently rely on `sequelize.sync()`, which must be replaced with reversible migrations for safe production B2B+B2C rollout.
5. **Recent Security Hardening Already Completed:** Webhook signature fail-closed (`payment.controller.js`), Razorpay signature fail-closed (`razorpayService.js`), COD-only guard (`order.controller.js`), `/verify-otp` rate limiting (`auth.routes.js`), `ShopPayout` transactional ledger (`shopOwner.controller.js`), `processRefund` transactional bounds (`admin.controller.js`), portal Rules-of-Hooks fixes, and `multer@^2.5.0` upgrade.
