# RUCHI BAZAAR — ADMIN OPERATIONS AUDIT (ZEPTO COMPARISON)

**Target System:** SuperAdmin Enterprise Console (`mainadmin`, Port 3005) -> `https://mainadmin.ruchibazaar.in`  
**Reference Benchmark:** Zepto Central Operations & Dark Store ERP  
**Audit Date:** November 28, 2026  
**Audit Standard:** Operational Scalability, Real-Time Fleet Visibility, Inventory Control  
**Mode:** Read-Only Code & API Inspection  

---

## 1. Executive Summary

A quick-commerce administration system must function as a high-velocity supply chain command center managing:
1. Multi-hub dark store footprints and polygon geofences.
2. Centralized master SKU catalog and automated pricing rules.
3. Inward goods receiving (GRN), batch tracking, and shelf/rack assignments.
4. Real-time fulfillment monitoring (Order-to-Pack SLA < 3 mins, Order-to-Dispatch SLA < 5 mins).
5. Delivery fleet density, rider batching, and cash-in-hand reconciliation.

The audit of `https://mainadmin.ruchibazaar.in` reveals a clean Tailwind dashboard that provides basic restaurant vendor management, but **completely lacks micro-fulfillment dark store operations, inventory management, and automated fulfillment monitoring**.

### Admin Operations Readiness Score: 22 / 100

---

## 2. Portal-by-Portal Operational Gap Analysis

### A. Dashboard & Real-Time Operational Analytics
| Feature | Zepto Admin Standard | Ruchi Bazaar Current (`mainadmin/src/app/SuperDashboard`) | Gap Classification |
|---|---|---|---|
| **Live Order Stream** | Real-time intake wallboard with SLA countdowns (<10 mins) per dark store | Static aggregated counters: Total Orders, Total Revenue, Active Customers | Partially Implemented |
| **Fulfillment Funnel Metrics** | Avg Pick Time (sec), Avg Pack Time (sec), Picker Utilization %, Rider Idle Time | Not available; only financial totals and generic order counts | Not Implemented |
| **Dark Store Heatmap** | Map view of dark stores with active order densities, stockout rates, and rider availability | Map view is absent; store-wise operational drilldown does not exist | Not Implemented |
| **SLA Breach Alerts** | Sound/visual alert when an order exceeds 3 minutes in packing or 7 minutes in dispatch | No operational timers or breach notifications | Not Implemented |

### B. Store & Dark Store Management
- **Current Implementation:**
  - `mainadmin/src/app/ManageVendors/page.jsx` provides CRUD operations for third-party restaurants (`name`, `address`, `cuisineType`, `isOpen`, `contact`).
  - No concept of company-operated micro-warehouses (dark stores).
- **Required Zepto Capabilities:**
  - Dark store creation with geo-coordinate boundaries (GeoJSON polygon).
  - Dark store capacity configuration: maximum hourly order throughput, packing bench count, and dispatch bay count.
  - Store-level operating parameters: shift timings, picking team roster, and geofence radius restrictions.

### C. Master Catalog & Product Management
- **Current Implementation:**
  - Products are stored as `Dishes` associated with individual restaurants.
  - There is no central catalog. If 10 stores carry "Coca-Cola 750ml", the admin must create 10 separate dish entries manually.
- **Required Zepto Capabilities:**
  - **Master Product Catalog:** Universal SKU directory containing standard EAN/UPC barcode, brand, category hierarchy, net weight, tax slab (GST/HSN), packaging dimensions, and high-res image assets.
  - **Store Mapping Engine:** Ability to activate or deactivate master SKUs per dark store with store-specific retail pricing and inventory allocations.

### D. Inventory Inwarding & Supply Chain (GRN)
- **Current Implementation:**
  - **Completely Missing.** The admin portal has no warehouse, purchase order, or stock inwarding module.
  - The only stock control in Ruchi Bazaar is a boolean toggle `isAvailable` on the dish edit screen.
- **Required Zepto Capabilities:**
  - **Purchase Orders (PO):** Supplier management, cost pricing, PO generation.
  - **Goods Received Notes (GRN):** Inwarding dock inspection, quantity verification, batch numbering, and expiry date logging.
  - **Inventory Adjustments:** Waste/damage write-offs, cycle counts, discrepancy approvals.

### E. Analysis of Static Mock Modules (`mainadmin/src/app/lib/api.js`)
Inspection of `mainadmin` source code revealed that **5 major operational modules return hardcoded static arrays**:
1. **Fraud Management (`mainadmin/src/app/FraudManagement/page.jsx`):** Uses mock static user list; no real transaction risk scoring or device fingerprinting.
2. **Support Center (`mainadmin/src/app/SupportCenter/page.jsx`):** Uses mock ticket array; customer tickets do not synchronize with backend support tables.
3. **Service Zones (`mainadmin/src/app/ServiceZones/page.jsx`):** Uses static hardcoded zone data; does not read or update database polygon coordinates.
4. **Notifications (`mainadmin/src/app/Notifications/page.jsx`):** Emits static alerts; lacks targeted push notification broadcast integration.
5. **System Settings (`mainadmin/src/app/Settings/page.jsx`):** Changes are saved in component state and discarded on page refresh.

---

## 3. Required Admin Architecture Transformations

1. **Rebuild SuperDashboard into a Live Dark Store Ops Center:**
   Add live WebSockets feeding real-time pick/pack SLA gauges, dark store capacity meters, and unassigned order alerts.
2. **Implement Master Product Catalog & Multi-Store Mapping:**
   Create a centralized product catalog allowing global SKU creation and localized pricing/activation across stores.
3. **Build the Inwarding & Stock Management Module (GRN):**
   Add purchase order creation, batch inwarding, expiry tracking, and stock reconciliation tools.
4. **Replace Mock Modules with Authoritative Endpoints:**
   Connect Fraud, Support, Service Zones, and System Settings to production database controllers.
