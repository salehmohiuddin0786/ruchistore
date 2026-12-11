# RUCHI STORE — PENDING ISSUES & OPERATIONAL NOTES

1. **93 Products with `image = NULL` in MySQL:** Storefront and detail pages now render each product's Category photo or Ruchi Store SVG fallback cleanly; individual product photos can be uploaded via `/shop-owner/products`.
2. **Dark Mode Toggle:** Global styling uses Ruchi Store's `#fffaf8` off-white and `#DC2626` red palette (with dark slate in `/admin/*`); a user-switchable global dark-mode toggle was not added to avoid altering existing storefront CSS.
3. **Production Deployment:** Run `npm run build` in `frontend/` and execute reversible migrations `001`–`004` on the VPS following `DEPLOYMENT_AND_ROLLBACK_RUNBOOK.md`.
