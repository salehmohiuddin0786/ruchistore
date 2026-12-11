# RUCHI STORE — AUTHENTICATION & AUTHORIZATION AUDIT

## 1. Authentication Architecture (`backend/controllers/auth.controller.js`, `middleware/auth.middleware.js`)
- **JWT Strategy:**
  - Short-lived access token (`JWT_EXPIRES_IN || "30m"`) + `7d` refresh token.
  - Issued both in JSON response and via `HttpOnly` cookie (`setTokenCookie`).
- **Frontend Token Handling (`frontend/src/api/apiClient.js:23-31` & `context/AuthContext.jsx`):**
  - `apiClient` sets `withCredentials: true` **and** reads `localStorage.getItem("token")` to attach `Authorization: Bearer <token>`.
  - Storing JWTs in `localStorage` (`41` references across `10` frontend files) exposes the access token to XSS if any script injection occurs; since `HttpOnly` cookies are already issued by the backend, `localStorage` token storage can be phased out.
- **OTP Flow (`backend/services/smsService.js`):**
  - 6-digit OTP hashed with `bcryptjs` and persisted in `otp_codes` table.
  - Enforces 45-second resend cooldown and 5 max verification attempts per OTP.
  - **Defect:** `smsService.js:45-50` logs the plaintext OTP to console without `NODE_ENV === "development"` guard.
  - **Defect:** `backend/routes/auth.routes.js:8` omits rate-limiting middleware on `POST /api/auth/verify-otp`.

---

## 2. Role-Based Access Control (RBAC)
- **Roles:** `CUSTOMER`, `SHOP_OWNER`, `DELIVERY_PARTNER`, `ADMIN`.
- **Middleware (`backend/middleware/auth.middleware.js`):**
  - `protect`: verifies Bearer header or cookie JWT, loads user from DB, rejects inactive/missing users.
  - `authorize(...roles)`: enforces role allowlist on protected routes.
- **Route Protection Verified:**
  - `backend/routes/admin.routes.js:1-59`: protected globally by `router.use(protect)` + `router.use(authorize("ADMIN"))`.
  - `backend/routes/shopOwner.routes.js:1-49`: protected globally by `router.use(protect)` + `router.use(authorize("SHOP_OWNER", "ADMIN"))`.
  - `backend/routes/order.routes.js:1-13`: protected globally by `router.use(protect)`.

---

## 3. Authorization Defects Found
1. **Role Self-Assignment on `/api/auth/register` (`backend/controllers/auth.controller.js:212`):**
   - `const assignedRole = ["SHOP_OWNER", "DELIVERY_PARTNER"].includes(role) ? role : "CUSTOMER";`
   - Any unauthenticated caller can register directly as `SHOP_OWNER` or `DELIVERY_PARTNER` without going through `/register-shop` or `/register-delivery` onboarding, leaving them with elevated roles and no linked `Shop`/`DeliveryPartner` entity.
2. **Hardcoded Fallback JWT Secrets (`auth.middleware.js:19,48`, `auth.controller.js:9-10`, `sockets/socketHandler.js:39`):**
   - Must be removed so tokens can never be verified against a known static string.
3. **Demo Role Aliases in `loginWithPassword` (`auth.controller.js`):**
   - Ensure non-production demo/alias shortcuts are disabled when `NODE_ENV === "production"`.
