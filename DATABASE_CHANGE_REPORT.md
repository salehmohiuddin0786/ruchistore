# RUCHI STORE — DATABASE CHANGE REPORT

- **Database:** MySQL `ruchi_store` (`55` tables total, all pre-existing customer/shop/order/payment records preserved).
- **Reversible Migrations Executed (`up`):**
  1. `001_phase3_core_inventory_pricing.js` — Extended `users`, `products`, `order_items`; created `warehouses`, `inventory_balances` (`129` rows backfilled), `stock_movements`, `order_item_allocations`, `wholesale_prices`, `price_tiers`, `shop_pricing_overrides`.
  2. `002_phase5_b2b_wholesale.js` — Created `b2b_carts`, `b2b_cart_items`, `purchase_orders`, `purchase_order_items`, `purchase_order_status_histories`.
  3. `003_phase6_warehouse_suppliers.js` — Created `suppliers`, `supplier_purchase_orders`, `goods_receipts`, `goods_receipt_items`, `b2b_deliveries`.
  4. `004_phase7_finance_invoices_audit.js` — Created `invoices`, `credit_accounts`, `credit_transactions`, `audit_logs`.
- **Additional Model:** `ShopPayout` (`shop_payouts`) for persistent shop payout tracking.
