# RUCHI STORE — FRONTEND AUDIT (`frontend/`)

## 1. Framework & Inventory (Verified)
- **Stack:** Next.js `15.1.7` (App Router), React `19.0.0`, Tailwind CSS v4 (`@tailwindcss/postcss`), Axios `1.7.9`, Socket.IO Client `4.8.4`, Framer Motion `12.4.7`, Lucide React `0.475.0`, `xlsx@^0.18.5`.
- **Scale:** **56** `page.jsx` routes + **31** supporting source files (`87` files in `frontend/src`).

---

## 2. Critical & High Frontend Findings
1. **Rules of Hooks Violations (`shop-owner/layout.jsx:29-42`, `delivery/layout.jsx:28-35`):**
   - Both layouts return `<>{children}</>` when `pathname` ends in `/login` **before** calling `useAuth()`, `useToast()`, `useState()`, and `useEffect()`. Navigating between login and dashboard routes triggers inconsistent hook counts across renders.
2. **Pre-Filled Default Credentials in Client Layouts:**
   - `admin/layout.jsx:39-40` (`"admin@store"` / `"Admin@123"`)
   - `shop-owner/layout.jsx:47-48` (`"owner@store"` / `"Admin@123"`)
   - `delivery/layout.jsx:39-40` (`"delivery@store"` / `"Admin@123"`)
3. **Dual Token Storage (`localStorage` + Cookies):**
   - `41` `localStorage` references across `10` files (`AuthContext.jsx` has `21`, `AuthModal.jsx` `4`, `apiClient.js` `3`, `CartContext.jsx` `3`).
   - `apiClient.js:25-27` injects `Authorization: Bearer <token>` from `localStorage`, while the backend already sets an `HttpOnly` cookie. Keeping JWTs in `localStorage` widens XSS blast radius.
4. **Raw `<img>` Tags Bypassing `next/image` Optimization:**
   - `16` raw `<img>` elements across `10` files (`app/shop-owner/shop/page.jsx` has `4`, `shop-owner/inventory/page.jsx` `2`, `shop-owner/products/page.jsx` `2`, `app/shop/[id]/page.jsx` `2`, plus `admin/products`, `cart`, `categories`, `orders/[id]`, `product/[id]`, `CategorySlider.jsx`).
   - `next.config.mjs` already configures AVIF/WebP and `minimumCacheTTL: 86400`, so migrating raw `<img>` tags to `<Image>` will directly improve LCP and bandwidth.
5. **Localhost Fallbacks (`4` files):**
   - `api/apiClient.js:10`, `app/sitemap.js`, `app/shop-owner/shop/page.jsx`, `lib/socket.js` contain `localhost` / `127.0.0.1` fallback URLs (ensure `NEXT_PUBLIC_*` env vars are always set in production).
6. **Client Dependency Risk (`xlsx@^0.18.5`):**
   - SheetJS `0.18.5` has known vulnerabilities when parsing untrusted `.xlsx` files; restrict to export-only or migrate to a maintained alternative.
