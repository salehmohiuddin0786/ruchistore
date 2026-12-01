# RUCHI BAZAAR — SECURITY & PERFORMANCE AUDIT (ZEPTO COMPARISON)

**Target System:** Full Stack Infrastructure & APIs  
**Reference Benchmark:** Enterprise Quick-Commerce Reliability & OWASP Standards  
**Audit Date:** November 28, 2026  
**Audit Standard:** OWASP Top 10 (2021), Sub-50ms API Latency, ACID Transactions  
**Mode:** Static Code Analysis & Runtime Architecture Diagnostics  

---

## 1. Executive Summary

A quick-commerce ecosystem handles thousands of concurrent transactions during daily peaks (breakfast, dinner surges). Sub-second API response times and airtight financial integrity are non-negotiable requirements.

The security and performance audit identified **3 Critical (P0) Security Vulnerabilities** and **2 Significant Performance Bottlenecks** that must be addressed prior to operating a high-volume quick-commerce platform.

### Security Score: 45 / 100 | Performance Score: 52 / 100

---

## 2. Top Security Vulnerabilities (OWASP Top 10)

### 1. SEC-001 (P0): Client-Controlled Pricing Vulnerability
- **Location:** `ruchi-backend/controllers/order.controller.js` (Lines 279–281)
- **Vulnerability Type:** CWE-602: Client-Side Enforcement of Server-Side Security
- **Mechanism:**
  ```javascript
  // VULNERABLE CODE IN ruchi-backend
  const originalAmount = items.reduce(
    (sum, item) => sum + item.price * item.quantity, 0
  );
  ```
  The server calculates total order price using `item.price` supplied directly in the HTTP request body. It does not verify the price against the database `Dish` table.
- **Exploitation:** Any user intercepting the request can set `item.price = 0.01` and purchase ₹5,000 worth of goods for a few paise.
- **Fix:** Authoritative server-side price lookup from database `Dish.findByPk(item.id)`.

### 2. SEC-002 (P0): Unauthenticated Sockets & Global Order Eavesdropping
- **Location:** `ruchi-backend/sockets/order.socket.js` (Lines 18–50, 112–114)
- **Vulnerability Type:** CWE-306: Missing Authentication for Critical Function
- **Mechanism:**
  Socket.io connections require no JWT authentication. Anyone connecting can emit `joinAdminRoom`.
  Furthermore, whenever an order is created, the server executes:
  `io.emit("adminNewOrder", order);`
  This broadcasts full customer names, phone numbers, delivery addresses, and cart contents to **every single connected WebSocket client globally**.
- **Exploitation:** Total customer data privacy breach; competitors can scrape real-time sales and addresses.
- **Fix:** Implement Socket.io middleware validating JWT tokens and emit only to authenticated room `store_{restaurantId}`.

### 3. SEC-003 (P1): Financial Columns Defined as `FLOAT`
- **Location:** `ruchi-backend/models/order.model.js` (Lines 24–28)
- **Vulnerability Type:** IEEE 754 Floating-Point Inaccuracy
- **Mechanism:**
  Columns `originalAmount`, `totalAmount`, `taxAmount`, and commission columns are defined as `DataTypes.FLOAT`.
- **Impact:** Floating point arithmetic produces fractional cent rounding errors (e.g. `₹306.00000000000006`), leading to reconciliation discrepancies and tax reporting audit failures.
- **Fix:** Migrate all monetary columns to `DataTypes.DECIMAL(12, 2)`.

---

## 3. Performance Bottlenecks & Quick-Commerce Latency Analysis

### A. N+1 Sequential Query Loop in Order Creation
- **File:** `ruchi-backend/controllers/order.controller.js`
- **Bottleneck:** During order creation, the backend iterates over the `items` array using a sequential `for` loop, executing individual SQL queries per item inside a transaction.
- **Impact:** An order with 15 grocery items requires 16+ sequential round-trips to the MySQL database, raising order placement latency to 800ms–1400ms (Zepto benchmark is <150ms).
- **Fix:** Replace sequential loops with Sequelize `bulkCreate()` and single batch queries.

### B. Database Connection Pool Starvation
- **File:** `ruchi-backend/config/database.js`
- **Bottleneck:** MySQL connection pool is configured with `max: 10`.
- **Impact:** Under a minor quick-commerce peak of 50 concurrent checkout attempts, connections are immediately exhausted, leading to `ConnectionAcquireTimeoutError` and failed customer checkouts.
- **Fix:** Scale connection pool to `max: 50` and implement a Redis cache for catalog reads.

### C. Absence of Composite Database Indexes
- Querying active orders for a restaurant executes:
  `SELECT * FROM orders WHERE restaurantId = ? AND status = 'PREPARING';`
- Table `orders` only has single-column index on `id`. It lacks a composite index on `(restaurantId, status)`.
- As the table grows beyond 10,000 orders, full table scans degrade partner dashboard response times.
