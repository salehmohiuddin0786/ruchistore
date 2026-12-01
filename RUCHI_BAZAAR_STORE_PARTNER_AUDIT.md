# RUCHI BAZAAR — STORE / PARTNER PORTAL AUDIT (ZEPTO COMPARISON)

**Target System:** Restaurant / Merchant Partner Portal (`admin`, Port 4001) -> `https://admin.ruchibazaar.in`  
**Reference Benchmark:** Zepto Dark Store In-Store Picking & Packing System  
**Audit Date:** November 28, 2026  
**Audit Standard:** Picking SLA (<120 seconds), Barcode Verification, Replacement Protocols  
**Mode:** Read-Only Verification  

---

## 1. Executive Summary

In Zepto's quick-commerce model, the dark store is not a restaurant kitchen where food is cooked; it is an optimized micro-fulfillment warehouse. The in-store portal is a **high-speed Picker & Packer Terminal** designed to assemble a 10-item grocery order in under **120 seconds**.

The audit of `https://admin.ruchibazaar.in` reveals a portal designed entirely for **restaurant chefs and kitchen managers** (managing menus, food preparation times, and dish cooking stages).

### Store / Partner Readiness Score: 15 / 100 (Incompatible Workflow)

---

## 2. Comparative Workflow Analysis: Zepto Picker vs. Ruchi Kitchen

| Operational Stage | Zepto Dark Store Picking Standard | Ruchi Bazaar Current Implementation (`admin`) | Gap Severity |
|---|---|---|---|
| **Order Ingestion** | Order pops up with loud audio alert and picking timer countdown (180s SLA) | Order appears in Kanban tab (`admin/src/app/Orders/page.jsx`) | High |
| **Picking Route Optimization** | Items ordered by warehouse rack/aisle location (e.g., Aisle 2 -> Shelf B -> Bin 4) | Items listed in arbitrary order as dishes on kitchen ticket | Critical |
| **Item Verification** | Picker scans item EAN barcode using camera or Bluetooth scanner; rejects invalid items | No barcode scanning; manual visual glance | Critical |
| **Missing Item Protocol** | Picker clicks "Item Missing" -> System auto-triggers 60-second replacement offer to customer app | Vendor must accept or reject whole order; no item replacement workflow | Critical |
| **Bagging & Sealing** | Items placed in paper/tamper-evident bag; bag sealed with scannable dispatch QR sticker | Food packed in takeout containers; no dispatch barcode | High |
| **Dispatch Handover** | Bag placed in dispatch cubby; rider scans bag QR to confirm pickup | Delivery rider arrives at counter and verbally asks for order number | High |

---

## 3. Deep Dive into the Current Partner Portal (`admin`)

### A. Order Processing Interface (`admin/src/app/Orders/page.jsx`)
- **Current Flow:**
  - Orders are received in `PENDING` status.
  - Merchant clicks **Accept Order** -> Status transitions to `PREPARING`.
  - Merchant clicks **Ready for Pickup** -> Status transitions to `READY_FOR_PICKUP`.
- **Why It Fails Quick Commerce:**
  1. **No Granular Item Status:** A grocery order typically contains 8 to 25 items. The system must track each item individually (`PENDING`, `PICKED`, `MISSING`, `SUBSTITUTED`). In Ruchi Bazaar, the order is a monolithic single block.
  2. **No Location Guidance:** Grocery dark stores hold 3,000+ SKUs. Without rack/bin coordinates, a picker spends 10 minutes wandering aisles instead of 90 seconds picking items.
  3. **No Weight Capture for Fresh Produce:** Fruits and vegetables sold by weight (e.g., 500g apples) need actual weight capture at the packing station (e.g., 520g weighed, customer billed accurately).

### B. Catalog & Stock Control (`admin/src/app/Menu/page.jsx`)
- The partner menu interface allows restaurants to create and edit dishes (`name`, `price`, `description`, `image`, `isAvailable`).
- There is **no quantity counter**. The partner cannot specify: *"I have exactly 14 packets of bread left"*. They can only mark bread available or unavailable.
- Once bread is marked available, the system allows infinite orders until someone manually toggles it off, guaranteeing stockouts and order cancellations.

---

## 4. Required Transformation to Dark Store Picking Terminal

To support Zepto-grade fulfillment, the partner portal must be re-engineered into a **Dark Store Operations App**:
1. **Pick List View:** Render orders sorted by warehouse walking path with shelf numbers (e.g. `[A-04-2] Amul Butter 500g`).
2. **Barcode Scanner Integration:** Web-camera or handheld scanner integration to verify scanned EAN barcode matches the order item.
3. **Customer Substitution Workflow:** Real-time Socket.io bridge enabling the picker to suggest an alternate brand if the requested SKU is damaged or missing.
4. **Dispatch QR Generator:** Print or display an order bag QR code that the delivery rider must scan before leaving the store.
