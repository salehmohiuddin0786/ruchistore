# RUCHI STORE — FUNCTIONALITY SCORECARD

| Portal / Module | Feature Area | Status | Notes |
|---|---|---|---|
| **Customer** | Browse, search, categories, product details, cart, COD checkout, orders, tracking | **WORKING** | `GET /api/products` 500 fixed; image fallback active |
| **Shop Owner** | Dashboard, products, dual-source inventory, B2C orders, earnings/payouts, B2B wholesale, POs | **WORKING** | Persistent `ShopPayout` & `RUCHI_SUPPLIED` stock receipt |
| **Delivery Partner** | Login, assigned B2C orders, pickup, delivery OTP, history, earnings | **WORKING** | Separated from B2B warehouse dispatch |
| **Warehouse Staff** | Operations dashboard, pick/pack, B2B dispatch, pickup code verification, GRN | **WORKING** | `/warehouse/dashboard` + `/api/warehouse/*` |
| **Admin & Finance** | Dashboard, users, shops, products, orders, payments, B2B POs, settlements, P&L | **WORKING** | P&L separates Gross Sales, COGS, Refunds & Net Profit |
| **Auth & Demo** | Standard login (`/login`), OTP login, One-Click Demo Login (6 roles) | **WORKING** | All 6 roles verified live with `/api/auth/me` |
