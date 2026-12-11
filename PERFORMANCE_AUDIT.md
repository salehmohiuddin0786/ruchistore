# RUCHI STORE — PERFORMANCE AUDIT

## 1. Backend Performance
1. **Synchronous Compression Blocking Node Event Loop (`backend/app.js:48-71`):**
   - `zlib.brotliCompressSync` / `zlib.gzipSync` runs synchronously on the main thread for responses `> 1KB`. Under concurrent catalog/order traffic, this stalls all other requests and Socket.IO heartbeats on the single Node event loop.
   - **Recommendation:** Remove synchronous `zlib.*Sync` compression and delegate compression to Nginx/Cloudflare or async `compression`.
2. **Database Indexing (Strong):**
   - `ruchi_store` has **112 indexes** and **43 foreign keys** across **33 tables**, supporting fast primary/foreign-key lookups.
3. **Pagination Controls:**
   - `order.controller.js:359` caps `limit` at `Math.min(50, ...)`, whereas `admin.controller.js:518` parses `limit = 20` without an explicit upper cap (`Math.min(100, ...)` recommended to prevent `limit=100000` queries).

---

## 2. Frontend Performance
1. **Next.js Configuration (`frontend/next.config.mjs`):**
   - Properly enables `compress: true`, `poweredByHeader: false`, `optimizePackageImports: ["lucide-react", "framer-motion"]`, `images.formats: ["image/avif", "image/webp"]`, `minimumCacheTTL: 86400`, and `immutable` 1-year `Cache-Control` headers for static assets.
2. **Unoptimized `<img>` Usage (`16` occurrences across `10` files):**
   - Product/shop/category/order pages (`shop-owner/shop/page.jsx`, `shop-owner/products/page.jsx`, `shop/[id]/page.jsx`, `CategorySlider.jsx`, etc.) render raw `<img>` tags instead of `next/image`, bypassing AVIF/WebP conversion, responsive `srcset`, and lazy-loading optimizations.
3. **Large Client-Only Bundles:**
   - `admin/layout.jsx`, `shop-owner/layout.jsx`, `delivery/layout.jsx` are `"use client"` layouts; `xlsx` (`^0.18.5`) should be dynamically imported (`import("xlsx")`) only when an export button is clicked so it does not bloat initial JS bundles.
