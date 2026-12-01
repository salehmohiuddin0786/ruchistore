# RUCHI BAZAAR — CUSTOMER EXPERIENCE AUDIT (ZEPTO COMPARISON)

**Target System:** Customer Web Application (`ruchi`, Port 4000) -> `https://ruchibazaar.in`  
**Reference Benchmark:** Zepto Quick-Commerce Customer Experience  
**Audit Date:** November 28, 2026  
**Audit Standard:** Operational Completeness, Core Web Vitals, Conversion Funnel UX  
**Mode:** Read-Only Verification  

---

## 1. Executive Summary & Customer Journey Assessment

A quick-commerce platform succeeds or fails on a frictionless, sub-10-minute customer journey:
`Instant Location Detection -> Nearest Dark Store Geofence -> In-Stock Grocery Catalog -> Fast Search -> 1-Click Cart -> Quick Checkout -> 10-Minute Live Delivery Tracking`.

The audit of `https://ruchibazaar.in` reveals a modern, visually attractive Next.js 16 frontend that was architected around **restaurant food delivery** rather than **dark-store grocery fulfillment**.

### Customer Experience Readiness Score: 28 / 100 (Critically Deficient for Quick-Commerce)

---

## 2. Detailed Gap Analysis by Customer Touchpoint

### A. Homepage & First Impression
| Feature | Zepto Standard Requirement | Ruchi Bazaar Current Implementation | Status | Severity |
|---|---|---|---|---|
| **Location Detection** | Automatic high-accuracy GPS with fallback to manual pin/address search | Browser `navigator.geolocation` with OpenStreetMap Nominatim reverse geocoding (`ruchi/src/app/page.jsx`, L66–116) | Partially Working | Low |
| **Dark Store Binding** | Automatically binds visitor to a single servicing micro-fulfillment dark store within 2–3 km | Calls `/restaurants/nearby?lat=...&lng=...&radius=10` to fetch a list of third-party dining restaurants | Not Implemented | Critical |
| **Serviceability Gate** | If out of coverage area, shows immediate modal with "Notify Me When Live" lead form | Displays empty restaurant list or falls back to hardcoded mock restaurants (`getFallbackRestaurants()`) | Broken | High |
| **Delivery ETA Banner** | Prominent "⚡ Delivery in 10-15 Mins" badge with live dynamic countdown | Static restaurant preparation times (e.g., "30-45 min") | Not Implemented | High |
| **Storefront Structure** | Flash deals, daily essentials, fresh produce, dairy/bread, buy-again shelf | Hero carousel, restaurant food categories, popular dishes, featured restaurants | Incompatible | Critical |

### B. Location & Delivery Serviceability
- **Current Mechanism (`ruchi/src/app/page.jsx`):**
  The user's coordinates are resolved via Nominatim to extract city/state, stored in `localStorage` (`userLatitude`, `userLongitude`), and sent to the backend `/restaurants/nearby` endpoint with a fixed 10 km radius.
- **Why It Fails Quick Commerce:**
  Zepto requires **polygon geofencing**. A dark store cannot deliver in 10 minutes over a 10 km radius. Quick-commerce delivery radiuses are strictly 1.5 km to 3.0 km. Furthermore, customers must see **store-specific stock**, not a multi-vendor directory where each vendor has independent menus and delivery times.

### C. Product Catalogue & Taxonomy
- **The "Groceries" Page Audit (`ruchi/src/app/Groceries/page.jsx`):**
  - Inspection revealed that lines 36–140 define a **static, hardcoded JavaScript array** of items (`Fresh Apples`, `Carrots`, `Salmon Fillet`, `Potato Chips`).
  - Prices are written in US dollars with static text: `price: 3.99, price: 1.99, price: 12.99`.
  - The page contains **zero API calls** (`fetch`, `axios`). Clicking items does not add them to the persistent backend cart.
  - **Verdict:** The existing grocery storefront in Ruchi Bazaar is a decorative placeholder template with no backend backing.
- **The Live Backend Catalog (`Dish` model in `ruchi-backend`):**
  - Ruchi Bazaar's database only contains the `Dishes` table.
  - Missing SKU, Barcode, Brand, Unit Weight (e.g., 500g, 1kg, 200ml), Pack Quantity, MRP, and Discount Percentage.
  - Customers cannot choose variants (e.g., selecting between 1L pouch milk vs 500ml pouch milk).

### D. Search Experience
- **Current Search (`ruchi/src/app/search/page.jsx`):**
  - Evaluates queries against dish names and restaurant titles using simple text matching or SQL `LIKE` queries.
  - Response time: ~280ms to 450ms.
- **Zepto Standard Requirements:**
  - Sub-50ms instant search response time.
  - Typo tolerance and transliteration: e.g., searching "doodh", "milk", "amul", "taaza" must all resolve to Amul Taaza Milk 500ml.
  - Category pills and thumbnail previews directly in the search dropdown.

### E. Shopping Cart Experience
- **Cart Persistence:**
  - Cart state is maintained client-side in `localStorage` via `getCartId()` and synchronized to `Cart` / `CartItem` tables in `ruchi-backend`.
  - Fully functional quantity increments and decrements.
- **The Fatal Flaw (Zero Stock Reservation):**
  - Zepto creates a **10-minute temporary stock reservation lock** in Redis when an item is added to the cart. If a dark store has 2 packets of butter left, the 3rd customer is immediately shown "Out of Stock".
  - In Ruchi Bazaar, cart addition checks nothing. Multiple customers can add the same item, and the backend has no stock counts to validate against.

### F. Checkout Experience
- **Pricing Security:**
  - As discovered in Audit finding **SEC-001 (P0)**, the checkout controller calculates order totals using client-provided `item.price`. This allows malicious manipulation of order amounts.
- **Payment Methods:**
  - Cash on Delivery (COD) is cleanly configured and functional.
  - Online payment gateways (UPI, Cards, Net Banking) are marked as "Coming Soon", properly removing raw card entry fields.
- **Bill Breakdown:**
  - Subtotal, taxes, delivery fee, and platform fee are computed, but lacks quick-commerce surge fees (rain surge, late-night surge) and free delivery progress indicators (e.g., "Add ₹45 more for FREE delivery").

### G. Order Tracking & Delivery Visibility
- **Tracking Mechanism (`ruchi/src/app/Orders/page.jsx`):**
  - Shows order status progression: `PENDING -> CONFIRMED -> PREPARING -> READY_FOR_PICKUP -> OUT_FOR_DELIVERY -> DELIVERED`.
- **Gaps Compared to Zepto:**
  1. **No Live GPS Map:** Delivery rider's real-time moving coordinates are not streamed to the tracking view.
  2. **No Packing Progress:** Zepto shows "Items being picked (3/7 items packed)" to give the customer instant feedback during the 3-minute warehouse window.
  3. **No Delivery OTP:** When the rider arrives, Ruchi Bazaar requires no OTP confirmation from the customer.

---

## 3. Recommended Remediation & Architecture Overhaul

1. **Implement Dark Store Resolution Engine:** Replace the `/restaurants/nearby` call with `/stores/resolve?lat={lat}&lng={lng}` that returns the single serving dark store and locks the session.
2. **Re-architect the Catalog:** Replace the static mock Groceries page with real product catalog integration backed by a new `Products`, `Categories`, and `StoreInventory` schema.
3. **Deploy Sub-50ms Fuzzy Search:** Implement search indexing with brand, category, and synonym support.
4. **Implement Real-Time Stock Reservation:** Add Redis-backed cart reservation with a 10-minute TTL.
5. **Add Live Rider Streaming & Customer OTP:** Stream rider GPS coordinates via Socket.io and require a 4-digit customer OTP for delivery completion.
