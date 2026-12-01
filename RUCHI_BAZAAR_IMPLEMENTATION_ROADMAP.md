# RUCHI BAZAAR — ZEPTO-STYLE IMPLEMENTATION ROADMAP

**Objective:** Transform Ruchi Bazaar into an Enterprise Quick-Commerce Platform  
**Architecture Standard:** Dark-Store Micro-Fulfillment, 10-Min Delivery SLA, Real-Time Stock Locking  
**Date:** November 28, 2026  
**Execution Mode:** Phased, Zero-Downtime Rollout Plan  

---

## 1. Roadmap Overview & Timeline

The transformation is structured into **8 Prioritized Phases** designed to preserve existing production stability while systematically adding quick-commerce capabilities:

```
[Phase 1: Emergency Fixes] ➔ [Phase 2: Geofencing & Dark Store] ➔ [Phase 3: Catalog & Inventory]
       ➔ [Phase 4: Customer UX] ➔ [Phase 5: Store Picking Terminal] ➔ [Phase 6: Auto Dispatch & OTP]
       ➔ [Phase 7: Real-Time Sync] ➔ [Phase 8: Scale & Production Hardening]
```

---

## 2. Phase-by-Phase Detailed Specifications

### Phase 1: Critical Bug Fixes & Security Lockdown (Days 1–3)
- **1.1 Server-Side Authoritative Pricing (P0):**
  - *Why:* Prevent customer price tampering (SEC-001).
  - *Action:* Modify `order.controller.js` to look up item prices authoritatively from database.
- **1.2 Socket.io Authentication & Private Rooms (P0):**
  - *Why:* Stop global leak of customer personal information (SEC-002).
  - *Action:* Add JWT handshake authentication; scope emissions to `store_{id}` and `customer_{id}`.
- **1.3 Foreign Key Delivery Constraint Fix (P0):**
  - *Why:* Allow delivery assignment without MySQL constraint crashes (DB-002).
  - *Action:* Re-link `orders.deliveryPartnerId` to `users.id`.
- **1.4 Currency Schema Hardening (P1):**
  - *Why:* Prevent floating point accounting errors.
  - *Action:* Migrate monetary columns to `DECIMAL(12, 2)`.

### Phase 2: Location Geofencing & Dark Store Engine (Days 4–7)
- **2.1 Dark Store Master Model:**
  - *Components:* Create `DarkStores` table (name, address, lat, lng, polygon_geojson, capacity, operating_hours).
- **2.2 Geofence Resolution API:**
  - *Endpoint:* `GET /api/stores/resolve?lat={lat}&lng={lng}`
  - *Logic:* Executes point-in-polygon algorithm to assign the exact dark store serving that pin within 2.5 km.
- **2.3 Out-of-Service Area Handling:**
  - *UI Action:* Display customer serviceability takeover modal with email/phone notification signup when coordinates fall outside all dark store polygons.

### Phase 3: Master Grocery Catalog & Multi-Store Inventory (Days 8–12)
- **3.1 Central Master Product Catalog:**
  - *Models:* Port `Product`, `Category`, `ProductVariant` from `ruchistore` into `ruchi-backend`.
  - *Attributes:* EAN Barcode, SKU, Brand, Unit (g, kg, ml, L, pack), MRP, Selling Price, HSN Code.
- **3.2 Multi-Store Inventory Ledger:**
  - *Model:* `StoreInventory` (`store_id`, `product_id`, `stock_quantity`, `reserved_quantity`, `low_stock_threshold`, `rack_location`).
- **3.3 Warehouse Inwarding (GRN) in SuperAdmin:**
  - *Portal:* Build inwarding view in `mainadmin` for purchase order entry and stock adjustments.

### Phase 4: Customer Quick-Commerce Storefront Revamp (Days 13–17)
- **4.1 Dynamic Grocery Storefront:**
  - *Portal:* Replace static mock `ruchi/src/app/Groceries/page.jsx` with real backend API integration.
  - *Components:* Category rail, subcategory chips, product variant drawer, discount badges (MRP vs Selling Price).
- **4.2 Sub-50ms Instant Fuzzy Search:**
  - *Endpoint:* `GET /api/products/search?storeId={id}&q={query}`
  - *Features:* Autocomplete pills, thumbnail previews, typo-tolerant search across brands and categories.
- **4.3 10-Minute Micro Delivery ETA:**
  - *UI Action:* Header badge dynamically displaying estimated arrival time based on current dark store queue.

### Phase 5: Dark Store Picking & Packing Terminal (Days 18–21)
- **5.1 Picking Terminal UI in Partner Portal (`admin`):**
  - *Features:* Convert kitchen kanban into a rapid warehouse picking terminal.
  - *Workflow:* Items sorted by rack/bin location (`A-02-1 -> B-05-3`).
- **5.2 Barcode Scan Verification:**
  - *Features:* Camera-based or barcode scanner verification to confirm correct SKU picked.
- **5.3 Item Replacement & Customer Communication:**
  - *Features:* Picker marks item out-of-stock; system triggers instant 60-second customer replacement approval modal.
- **5.4 Dispatch Bag QR Labeling:**
  - *Features:* Sealed bag QR code generation for tamper-evident rider handover.

### Phase 6: Automated Dispatch & Delivery Verification (Days 22–25)
- **6.1 Nearest-Rider Auto-Dispatch Engine:**
  - *Action:* Activate `deliveryAssignment.service.js` on `CONFIRMED` order status event.
  - *Algorithm:* Dispatches nearest available rider within 1.5 km while order is in final 60 seconds of packing.
- **6.2 Mandatory Customer Delivery OTP:**
  - *Action:* Generate cryptographically secure 4-digit OTP; require delivery partner entry on `/delivery/verify-otp`.
- **6.3 Real-Time Rider Geolocation Streaming:**
  - *Action:* Rider portal streams GPS coordinates via WebSocket; customer tracking view renders moving rider on live map.

### Phase 7: Real-Time Synchronization & Inventory Locking (Days 26–28)
- **7.1 Redis-Backed Cart Stock Reservation:**
  - *Logic:* Cart addition places 10-minute temporary inventory reservation in Redis to prevent overselling.
- **7.2 Stock Deductions & Automatic Restocking:**
  - *Logic:* `CONFIRMED` orders deduct from `stock_quantity`; `CANCELLED` orders automatically release reserved inventory.
- **7.3 Redis Multi-Instance Socket Adapter:**
  - *Architecture:* Connect Socket.io to Redis pub/sub adapter to ensure cross-process real-time event broadcasting.

### Phase 8: Hardening, Performance Tuning & Go-Live (Days 29–30)
- **8.1 Database Indexing & N+1 Query Elimination:**
  - *Action:* Add composite indexes and batch queries using Sequelize `bulkCreate()`.
- **8.2 Load Testing & 10-Minute SLA Verification:**
  - *Simulation:* Simulate 100 concurrent checkout requests and measure pick-to-dispatch latency under 5 minutes.
- **8.3 Production Go-Live & Verification.**
