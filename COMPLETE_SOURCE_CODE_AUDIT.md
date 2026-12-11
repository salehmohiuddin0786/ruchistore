# RUCHI STORE — COMPLETE SOURCE CODE AUDIT

## 1. Repository Structure & Metrics (Verified)
- **Backend (`g:\Usama\Usama\ruchistore\backend`):**
  - Entrypoint: `server.js` (45 lines) & `app.js`
  - Modules: `18` route files (`routes/`), `18` controller files (`controllers/`), `4` middleware files (`auth.middleware.js`, `error.middleware.js`, `rateLimit.middleware.js`, `upload.middleware.js`), `6` service files (`deliveryAssignment`, `inventoryService`, `orderStateMachine`, `pricingService`, `razorpayService`, `smsService`), `1` socket handler (`sockets/socketHandler.js`), `1` background monitor (`jobs/assignmentJob.js`), `1` unit test suite (`tests/run-tests.js`).
- **Frontend (`g:\Usama\Usama\ruchistore\frontend`):**
  - `src/`: **56** Next.js App Router `page.jsx` files + **31** supporting components/contexts/API/lib files (`87` JS/JSX files total).
  - Static scan counts across `frontend/src`: `localStorage` (`41` occurrences across `10` files), `dangerouslySetInnerHTML` (`3`), raw `<img>` (`16` across `10` files), `localhost`/`127.0.0.1` references (`4`), `console.log` (`5`).

---

## 2. Code Quality & Architecture Findings

### 2.1 React Rules of Hooks Violation in Portal Layouts (HIGH — Bug)
- **Files:**
  - `frontend/src/app/shop-owner/layout.jsx:29-42`
  - `frontend/src/app/delivery/layout.jsx:28-35`
- **Evidence:** Both layouts execute an early return (`if (pathname === "/shop-owner/login") return <>{children}</>;` and `if (pathname === "/delivery/login") return <>{children}</>;`) **before** calling `useAuth()`, `useToast()`, `useState()`, and `useEffect()`.
- **Impact:** Violates React's Rules of Hooks when navigating between `/login` and authenticated portal subpages, risking runtime hook-order crashes in React 19.
- **Fix:** Move all hooks above the conditional return, or extract a separate wrapper component for authenticated routes.

### 2.2 Hardcoded Default Credentials in Client Layouts (MEDIUM — Security / Hygiene)
- **Files:**
  - `frontend/src/app/admin/layout.jsx:39-40`: `useState("admin@store")`, `useState("Admin@123")`
  - `frontend/src/app/shop-owner/layout.jsx:47-48`: `useState("owner@store")`, `useState("Admin@123")`
  - `frontend/src/app/delivery/layout.jsx:39-40`: `useState("delivery@store")`, `useState("Admin@123")`
- **Impact:** Ships demo/default login credentials directly in production client JavaScript bundles.
- **Fix:** Initialize login form state to `""` in production builds (or gate demo prefill behind `process.env.NODE_ENV === "development"`).

### 2.3 Hardcoded Fallback Secrets & Placeholder Keys (MEDIUM)
- **Files:**
  - `backend/middleware/auth.middleware.js:19,48` (`"ruchistore_super_secret_jwt_key_2026_xyz"`)
  - `backend/controllers/auth.controller.js:9-10` (`"ruchistore_super_secret_jwt_key_2026_xyz"`, `"ruchistore_refresh_jwt_key_2026_abc"`)
  - `backend/sockets/socketHandler.js:39` (`"ruchistore_super_secret_jwt_key_2026_xyz"`)
  - `backend/controllers/order.controller.js:308` (`"rzp_test_placeholder"`)
- **Impact:** While `server.js:11-17` fails fast if `JWT_SECRET` is missing, importing middleware/controllers in scripts or tests still exposes hardcoded fallback strings in source code.
- **Fix:** Remove hardcoded secret fallbacks completely and centralize `getJwtSecret()` / `getRefreshSecret()` with explicit runtime assertions.

### 2.4 Synchronous Compression Blocking Event Loop (MEDIUM — Performance)
- **File:** `backend/app.js:48-71`
- **Evidence:** Uses `zlib.brotliCompressSync` / `zlib.gzipSync` inside response middleware for payloads `> 1KB`.
- **Fix:** Replace with async `compression` middleware or offload compression to Nginx/Cloudflare at the reverse proxy layer.

### 2.5 Raw OTP Logging in `smsService.js` (MEDIUM — Security / PII)
- **File:** `backend/services/smsService.js:45-50`
- **Evidence:** Logs the generated 6-digit OTP to stdout without restricting to `NODE_ENV === "development"`.
- **Fix:** Gate console OTP output strictly behind `process.env.NODE_ENV === "development"` and `process.env.ALLOW_DEV_OTP_LOG === "true"`.

### 2.6 Automated Test Coverage
- `node tests/run-tests.js` passed **6/6** unit tests (`money.js`, `pricingService.js`, `orderStateMachine.js`).
- **Gap:** Zero automated integration/API tests for `auth.controller.js`, `payment.controller.js`, `order.controller.js`, `shopOwner.controller.js`, or `admin.controller.js`.
