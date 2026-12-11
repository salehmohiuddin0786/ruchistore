# RUCHI STORE — REVERSIBLE DATABASE MIGRATION PLAN

**Guiding Principle:** Zero destructive resets. Reuse all **33** existing tables (+ `shop_payouts`), add `sequelize-cli` (or versioned SQL) migrations with `up()` and `down()` rollback scripts, and preserve all existing customer, shop, order, and payment records.

---

## 1. Existing Tables Reused Without Duplication
- `users`, `shops`, `shop_documents`, `shop_payouts`, `categories`, `products`, `product_variants`, `addresses`, `carts`, `cart_items`, `orders`, `order_items`, `order_status_histories`, `payments`, `refunds`, `delivery_partners`, `delivery_assignments`, `delivery_locations`, `delivery_earnings`, `coupons`, `coupon_usages`, `notifications`, `device_tokens`, `support_tickets`, `support_messages`.

---

## 2. Additive Alterations to Existing Tables (Phase 3–4)
| Migration | Table | Columns / Changes (`up` + reversible `down`) |
|---|---|---|
| `001_extend_users_roles` | `users` | Extend `role` ENUM to include `WAREHOUSE_STAFF`, `FINANCE_ADMIN`; add `soft_deleted_at` (`DATE`, nullable). |
| `002_extend_products_catalog` | `products` | Make `shop_id` nullable (for central Ruchi catalog items), add `is_b2b_enabled` (`BOOLEAN DEFAULT false`), `is_b2c_enabled` (`BOOLEAN DEFAULT true`), `hsn_code`, `gst_rate` (`DECIMAL(5,2) DEFAULT 5.00`), `moq` (`INTEGER DEFAULT 1`), `cost_price` (`DECIMAL(10,2)`). |
| `003_extend_order_items_alloc` | `order_items` | Add `cost_price` (`DECIMAL(10,2)`), `primary_source` (`ENUM('SHOP_OWNED','RUCHI_SUPPLIED','MIXED')`). |

---

## 3. New Tables (Phased Rollout)

### Phase 3: Centralized Inventory & Pricing Foundation
1. **`warehouses`**: `id`, `name`, `code` (unique), `address`, `city`, `state`, `pincode`, `latitude`, `longitude`, `manager_user_id`, `is_active`, timestamps.
2. **`inventory_balances`**: `id`, `product_id` (FK), `variant_id` (nullable FK), `owner_type` (`ENUM('WAREHOUSE','SHOP')`), `owner_id` (warehouse or shop ID), `warehouse_id` (nullable FK), `shop_id` (nullable FK), `stock_source` (`ENUM('WAREHOUSE','SHOP_OWNED','RUCHI_SUPPLIED')`), `physical_qty`, `reserved_qty`, `damaged_qty`, `purchase_cost` (`DECIMAL(10,2)`), `selling_price` (`DECIMAL(10,2)`), `batch_number`, `expiry_date`, `low_stock_threshold`, timestamps.  
   - *Backfill:* Non-destructively copy existing `inventory` rows into `inventory_balances` (`owner_type='SHOP'`, `stock_source='SHOP_OWNED'`). Keep `inventory` synced during transition for 100% backward compatibility.
3. **`stock_movements`** (Immutable Ledger): `id`, `balance_id` (FK), `product_id`, `movement_type` (`ENUM('STOCK_IN','STOCK_OUT','RESERVED','RELEASED','DEDUCTED','TRANSFER_OUT','TRANSFER_IN','DAMAGED','RETURN_IN','ADJUSTMENT')`), `quantity`, `physical_before`, `physical_after`, `reserved_before`, `reserved_after`, `reference_type`, `reference_id`, `performed_by_id`, `notes`, `created_at` (no `updated_at` / immutable).
4. **`order_item_allocations`**: `id`, `order_item_id` (FK), `balance_id` (FK), `stock_source`, `quantity`, `unit_cost` (`DECIMAL(10,2)`), timestamps.
5. **`wholesale_prices`** & **`price_tiers`**:
   - `wholesale_prices`: `product_id`, `base_wholesale_price` (`DECIMAL(10,2)`), `moq`, `max_qty`, `is_active`.
   - `price_tiers`: `wholesale_price_id`, `min_qty`, `max_qty`, `unit_price` (`DECIMAL(10,2)`), `discount_percent`.
   - `shop_pricing_overrides`: `shop_id`, `product_id`, `negotiated_price` (`DECIMAL(10,2)`), `valid_until`.

### Phase 5–7: B2B Orders, Warehouse, Suppliers & Finance
6. **`b2b_carts` & `b2b_cart_items`**: Shop-scoped wholesale cart.
7. **`purchase_orders` & `purchase_order_items`**: Full 18-status B2B lifecycle, `delivery_mode` (`DELIVERY` | `WAREHOUSE_PICKUP`), `warehouse_id`, `mov_met`, `subtotal`, `bulk_discount`, `tax_amount`, `shipping_charge`, `credit_used`, `paid_amount`, `total_amount`, `payment_status`, `pickup_code`.
8. **`b2b_deliveries` & `b2b_pickup_slots`**: Dispatch vehicle/driver or shop pickup verification.
9. **`suppliers`, `supplier_purchase_orders`, `goods_receipts`, `goods_receipt_items`**: Inbound warehouse procurement & QC inspection.
10. **`invoices` & `credit_notes`**: Sequential tax invoice numbers (`INV-B2C-...`, `INV-B2B-...`), GST breakdown.
11. **`credit_accounts` & `credit_transactions`**: Approved B2B credit limits, used balance, due dates, repayments.
12. **`audit_logs`**: Immutable admin/warehouse/finance action trail (`actor_id`, `role`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json`, `ip_address`, `created_at`).

---

## 4. Rollback & Safety Protocol
- Every migration implements `down()` to drop only newly created columns/tables without touching pre-existing data.
- Take a full `mysqldump --single-transaction ruchi_store > backup_pre_phase_<N>.sql` before running any migration.
