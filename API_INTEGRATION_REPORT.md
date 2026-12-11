# RUCHI STORE — API INTEGRATION REPORT

- **Customer & Storefront:** `/api/products`, `/api/categories`, `/api/shops`, `/api/search`, `/api/cart`, `/api/orders` (COD-only guard), `/api/addresses`, `/api/favorites`, `/api/notifications`.
- **Auth & Demo:** `/api/auth/login`, `/api/auth/send-otp`, `/api/auth/verify-otp` (`otpLimiter`), `/api/auth/demo-roles`, `/api/auth/demo-login`, `/api/auth/me`.
- **Shop Owner (B2C + B2B):** `/api/shop-owner/*`, `/api/inventory/{shop,adjust,movements}`, `/api/wholesale/{products,cart}`, `/api/purchase-orders/*`, `/api/invoices/B2B/:id`.
- **Warehouse & Suppliers:** `/api/warehouse/{dashboard,goods-receipts,purchase-orders/:poId/pack,dispatch,pickup-verify}`, `/api/suppliers/*`.
- **Finance & Admin:** `/api/reports/{pnl,audit-logs}`, `/api/settlements/*`, `/api/admin/*`.
