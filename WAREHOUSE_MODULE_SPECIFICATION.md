# RUCHI STORE — WAREHOUSE MODULE SPECIFICATION

- **Routes (`frontend/src/app/warehouse/`):**
  - `/warehouse/dashboard` — Operations Queue: Pending B2B PO Pick & Pack, Dispatch, Pickup Code Verification.
  - `/warehouse/receiving` — Goods Receiving (GRN): Supplier/Warehouse selection, accepted & damaged quantities, unit cost, batch number, expiry date (`POST /api/warehouse/goods-receipts`).
  - `/warehouse/inventory` — Warehouse Inventory & Ledger: Search by SKU/name/batch, available vs damaged qty, authorized stock adjustments (`POST /api/inventory/adjust`), and immutable movement history (`GET /api/inventory/movements`).
  - `/warehouse/returns` — Returns & Quality Inspection: Inspect `RETURN_REQUESTED` B2B POs and approve `RETURNED` transitions.
- **Backend APIs:** `/api/warehouse/*`, `/api/suppliers/*`, `/api/inventory/*` gated by `protect` + `authorize("WAREHOUSE_STAFF", "ADMIN")`.
