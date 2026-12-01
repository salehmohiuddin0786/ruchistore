# RUCHI BAZAAR — INVENTORY MANAGEMENT AUDIT (ZEPTO COMPARISON)

**Target System:** Database & Business Logic (`ruchi_bazaar` MySQL Database)  
**Reference Benchmark:** Zepto Real-Time Inventory Control & Reservation Engine  
**Audit Date:** November 28, 2026  
**Audit Standard:** ACID Stock Consistency, Race Condition Prevention, Batch Tracking  
**Mode:** Read-Only Schema & Logic Inspection  

---

## 1. Executive Summary

In a 10-minute quick-commerce operation, inventory management is the central source of truth. If a customer orders an item that is out of stock, the entire 10-minute promise breaks. Zepto operates on:
`Total Stock = Available Stock + Reserved Stock (in active carts) + Damaged Stock`.

The database inspection of Ruchi Bazaar (`ruchi_bazaar`) reveals that **the system has no inventory tracking system whatsoever**. The platform only tracks whether a dish is generally available via a single boolean flag.

### Inventory Management Readiness Score: 8 / 100 (Virtually Non-Existent)

---

## 2. Schema Comparison: Ruchi Bazaar vs. Zepto Inventory Standard

### Current Ruchi Bazaar Schema (`ruchi-backend/models/dish.model.js`):
```javascript
module.exports = (sequelize) => {
  return sequelize.define("Dish", {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT },
    price: { type: DataTypes.FLOAT, allowNull: false },
    image: { type: DataTypes.STRING },
    isAvailable: { type: DataTypes.BOOLEAN, defaultValue: true }, // ONLY FLAG!
  });
};
```

### What Zepto Quick-Commerce Requires (and what exists in `ruchistore`):
```javascript
// Required Inventory Model (similar to G:/Usama/Usama/ruchistore/backend/models\Inventory.js)
const Inventory = sequelize.define("Inventory", {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  product_id: { type: DataTypes.INTEGER, allowNull: false },
  store_id: { type: DataTypes.INTEGER, allowNull: false },
  stock_quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  reserved_quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  low_stock_threshold: { type: DataTypes.INTEGER, defaultValue: 5 },
  rack_location: { type: DataTypes.STRING }, // e.g. "RACK-A-04"
  batch_number: { type: DataTypes.STRING },
  expiry_date: { type: DataTypes.DATEONLY },
});
```

---

## 3. Inventory Workflow Failure Points

### A. Overselling & Race Conditions
- **Current Behavior:**
  When an order is submitted in `ruchi-backend/controllers/order.controller.js`, the code creates an `Order` and multiple `OrderItem` records.
  It **does not decrement any stock number** because no stock quantity column exists.
- **Risk:**
  If 100 customers order 100 units of an item simultaneously, every single order will be accepted, even if the store only has 2 units on the shelf.

### B. Absence of Cart Reservation Locks
- Zepto places a temporary Redis lock on inventory when a customer adds an item to their cart. This lock has a Time-To-Live (TTL) of 10 minutes.
- If the customer completes checkout within 10 minutes, `reserved_quantity` is converted into a permanent stock deduction.
- If the cart expires or is abandoned, the reservation lock is automatically released back to the general pool.
- Ruchi Bazaar has zero cart reservation mechanisms.

### C. Cancellation Replenishment Failure
- In `order.controller.js`, cancelling an order simply changes `status = 'CANCELLED'`.
- Because there is no inventory ledger, cancelled orders do not restock items.

---

## 4. Required Inventory Architecture Transformation

To support quick commerce, Ruchi Bazaar must adopt the schema pattern already drafted in `ruchistore`:
1. **Migrate from Dishes to Products & SKUs:** Introduce `Product` table with master barcode, brand, category, and unit definitions.
2. **Deploy Multi-Store Inventory Table:** Implement `store_inventory` with `stock_quantity`, `reserved_quantity`, and `low_stock_threshold`.
3. **Implement Redis Inventory Locking:** Lock inventory on cart addition and enforce atomicity with Redis or MySQL row-level locking (`SELECT ... FOR UPDATE`).
4. **Log Inventory Transactions:** Create an audit ledger (`inventory_transactions`) tracking all stock movements (Inward, Sold, Returned, Damaged, Expired).
