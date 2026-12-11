# RUCHI STORE — PENDING ITEMS & DEPLOYMENT NOTES

1. **93 Products with `image = NULL` in `ruchi_store`:** These now gracefully display their Category photo or Ruchi Store branded placeholder instead of broken icons; shop owners/admins can upload individual product photos anytime via `/shop-owner/products`.
2. **Production Demo Toggle:** Set `ENABLE_DEMO_LOGIN=false` (or omit it in `NODE_ENV=production`) on live production if you want to disable one-click demo buttons for public visitors, or set `ENABLE_DEMO_LOGIN=true` on staging/demo servers.
3. **Deployment & Rollback:** Follow [DEPLOYMENT_AND_ROLLBACK_RUNBOOK.md](file:///g:/Usama/Usama/ruchistore/DEPLOYMENT_AND_ROLLBACK_RUNBOOK.md) when pushing to the Ubuntu VPS.
