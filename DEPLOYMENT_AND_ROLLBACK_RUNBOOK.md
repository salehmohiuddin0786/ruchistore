# RUCHI STORE — DEPLOYMENT, BACKUP & ROLLBACK RUNBOOK (PHASE 10)

## 1. Pre-Deployment Backup (Mandatory)
Before running any database migration on staging or production, take a consistent snapshot:
```bash
mysqldump --single-transaction --routines --triggers -u <DB_USER> -p ruchi_store > ruchi_store_backup_$(date +%F_%H%M).sql
```

---

## 2. Environment Configuration (`backend/.env`)
- **Required:** `DB_HOST`, `DB_PORT`, `DB_NAME=ruchi_store`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `JWT_REFRESH_SECRET`
- **Payment Mode:**
  - **COD-Only (Current Default):** Omit `ENABLE_ONLINE_PAYMENTS` (or set `ENABLE_ONLINE_PAYMENTS=false`). Online payment orders are rejected with `400 ONLINE_PAYMENT_DISABLED`.
  - **Live Razorpay (Future):** Set `ENABLE_ONLINE_PAYMENTS=true`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.

---

## 3. Ordered Reversible Database Migrations
Run from `backend/` in exact sequence:
```bash
cd /home/digital/apps/ruchistore/backend
npm install
node migrations/001_phase3_core_inventory_pricing.js up
node migrations/002_phase5_b2b_wholesale.js up
node migrations/003_phase6_warehouse_suppliers.js up
node migrations/004_phase7_finance_invoices_audit.js up
```

### Rollback Commands (If Needed)
```bash
# Roll back in reverse order (drops only newly added Phase 3-7 tables)
node migrations/004_phase7_finance_invoices_audit.js down
node migrations/003_phase6_warehouse_suppliers.js down
node migrations/002_phase5_b2b_wholesale.js down
node migrations/001_phase3_core_inventory_pricing.js down

# Or restore full pre-migration snapshot:
mysql -u <DB_USER> -p ruchi_store < ruchi_store_backup_<timestamp>.sql
```

---

## 4. Verification & PM2 Restart
```bash
# Backend unit tests
cd /home/digital/apps/ruchistore/backend
node tests/run-tests.js

# Frontend build & PM2 restart
cd /home/digital/apps/ruchistore/frontend
npm run build
pm2 restart ruchistore-api ruchistore-web --update-env
```
