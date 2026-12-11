# RUCHI STORE — 10-PHASE IMPLEMENTATION ROADMAP

| Phase | Scope | Key Deliverables & Exit Gate |
|---|---|---|
| **Phase 1** | Complete Existing Project Audit | `COMPLETE_PROJECT_AUDIT.md`, `SECURITY_AUDIT.md`, `EXISTING_VS_REQUIRED_FEATURES.md` **(Completed)** |
| **Phase 2** | Architecture & DB Migration Planning | `FINAL_SYSTEM_ARCHITECTURE.md`, `DATABASE_MIGRATION_PLAN.md`, `API_SPECIFICATION.md`, `IMPLEMENTATION_ROADMAP.md`, `TESTING_STRATEGY.md` **(Completed — Awaiting Approval)** |
| **Phase 3** | Core Product, Pricing & Inventory Foundation | Reversible migrations `001–003` + `warehouses`, `inventory_balances`, `stock_movements`, `wholesale_prices`, `price_tiers`; centralized `inventoryService` & `wholesalePricingService`; unit + concurrency tests. |
| **Phase 4** | B2C Workflow Integration | `order_item_allocations` in `order.controller.js` (`SHOP_OWNED` + `RUCHI_SUPPLIED` split), Shop Owner dual-inventory UI indicators, B2C regression tests. |
| **Phase 5** | B2B Wholesale Implementation | `b2b_carts`, `purchase_orders`, `b2bOrderStateMachine.js`, `/api/wholesale/*`, `/api/purchase-orders/*`, Shop Owner B2B Wholesale portal tabs + Reorder. |
| **Phase 6** | Warehouse & Dispatch Management | `WAREHOUSE_STAFF` role, `suppliers`, `goods_receipts`, pick/pack/dispatch & shop pickup verification, `/warehouse/*` Next.js portal, warehouse-to-shop receipt confirmation. |
| **Phase 7** | Finance, Invoices & Settlements | `invoices` (PDF/HTML), `credit_accounts`, `credit_notes`, Admin settlement approvals, P&L reporting (Gross Sales vs COGS vs Net Profit). |
| **Phase 8** | Notifications & Reporting | B2B & B2C notification templates, daily/monthly financial & inventory reports, Admin `audit_logs` viewer. |
| **Phase 9** | Security, Performance & Automated Testing | Full B2C + B2B + Security automated test suite, IDOR & concurrency stress tests, pagination/caching audit. |
| **Phase 10** | Staging Deployment, Pilot & Production Rollout | Pre-migration DB backup, staging dry run with rollback drill, pilot shop onboarding, production cutover. |
