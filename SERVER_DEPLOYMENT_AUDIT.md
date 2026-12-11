# RUCHI STORE — SERVER & DEPLOYMENT AUDIT

## 1. Observed Runtime & Configuration Architecture
- **Ports & Services:**
  - Backend API & Socket.IO: `backend/server.js:19` (`PORT || 7002`), health check at `http://localhost:7002/`.
  - Frontend Web: `frontend/package.json` (`next dev -p 4007` / `next start -p 4007`).
  - Production Domains (verified in `frontend/src/api/apiClient.js:6-7`): `store.ruchibazaar.in` -> `https://api-store.ruchibazaar.in/api`; `next.config.mjs:35-46` also rewrites `/api/*` and `/uploads/*` to `BACKEND_INTERNAL_URL || "http://localhost:7002"`.
- **Startup Environment Guard (`backend/server.js:11-17`):**
  - Fails fast on startup if `DB_NAME` or `JWT_SECRET` is missing.
  - **Gap:** Does **not** fail fast on `RAZORPAY_KEY_SECRET` or `RAZORPAY_WEBHOOK_SECRET`, allowing the server to boot into a state where `razorpayService.js` and `payment.controller.js` silently accept forged payments.

---

## 2. Infrastructure & Operational Risks
1. **Single-Process Background Job (`backend/server.js:31`):**
   - `startAssignmentMonitor()` (`jobs/assignmentJob.js`) starts inside `server.js`. Running PM2 in `cluster` mode (>1 instance) would spawn duplicate assignment monitors per worker. Keep PM2 in `fork` mode (1 instance) or move the monitor to a dedicated worker/distributed lock.
2. **Local Disk Uploads (`backend/uploads/`):**
   - Product/shop/document uploads are stored locally on disk via `multer` (`upload.middleware.js`). Ensure regular backups of `backend/uploads/` alongside `mysqldump` of `ruchi_store`.
3. **VPS / Reverse Proxy / Firewall Verification Needed:**
   - From the local Windows workspace, live Ubuntu VPS Nginx vhosts, UFW rules, PM2 `ecosystem.config.js`, and Cloudflare SSL/WAF settings were not directly accessible; verify on the VPS that port `7002` and `3306` are not publicly exposed outside localhost/Nginx and that `client_max_body_size` in Nginx matches Multer's `10MB` limit.
