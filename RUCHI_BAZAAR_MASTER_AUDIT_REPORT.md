# RUCHI BAZAAR — COMPLETE ENTERPRISE MASTER AUDIT REPORT
**Target Ecosystem:**
- Customer Web Platform: `https://ruchibazaar.in` (Port 4000)
- Restaurant Partner Portal: `https://admin.ruchibazaar.in` (Port 4001)
- Delivery Fleet Portal: `https://delivery.ruchibazaar.in` (Port 4002)
- SuperAdmin Enterprise Console: `https://mainadmin.ruchibazaar.in` (Port 3005)
- Backend REST & Real-Time API: `https://api.ruchibazaar.in` (Port 7000)
- Mobile Applications: Capacitor Android Wrappers (`dist-apks`, `dist-aabs`)

**Audit Type:** Technical + Security + Performance + Business Logic + Infrastructure + QA  
**Audit Standard:** OWASP Top 10 (2021), OWASP ASVS v4.0, PCI-DSS v4.0, DPDP Act 2023, ISO/IEC 25010  
**Mode:** Read-Only Code Inspection & Database Diagnostics  
**Date of Audit:** November 28, 2026  

---

## 1. Executive Summary & Overall Platform Score

An exhaustive, read-only enterprise software audit was executed across the entire Ruchi Bazaar e-commerce ecosystem. The platform represents an ambitious, multi-portal hyperlocal food and grocery marketplace featuring customer ordering, merchant kitchen management, rider dispatch tracking, and a comprehensive super-administration console.

The frontend portals are modern, built with Next.js 16 and Tailwind CSS, featuring extensive SEO optimization, rich schemas, and responsive mobile layouts. The backend is powered by Node.js, Express 5, Sequelize ORM, and Socket.io.

However, the audit identified **20 verifiable issues**, including **4 Critical (P0)** and **6 High (P1)** vulnerabilities that currently compromise transaction security, financial integrity, rider dispatch operations, and data privacy.

### Official Audit Scorecard

| Area Evaluated | Score (/100) | Assessment Status | Primary Driver of Score |
|---|---|---|---|
| **Customer Panel** (`ruchi`) | **68 / 100** | Needs Attention | Rich SEO & UX; marred by client-controlled price submission & phantom card inputs |
| **Merchant Partner Panel** (`admin`) | **62 / 100** | Operational with Defects | Clean kitchen order tracking; lacks status validation & auto-dispatch trigger |
| **Delivery Fleet Panel** (`delivery`) | **50 / 100** | Severely Impaired | Complete delivery lacking OTP; mock ratings; foreign key constraint conflict |
| **SuperAdmin Panel** (`mainadmin`) | **52 / 100** | Partially Functional | Strong vendor/customer management; 5 major modules return hardcoded mock data |
| **Backend & REST API** (`ruchi-backend`) | **58 / 100** | Vulnerable | Express 5 baseline good; client pricing vulnerability & dead auto-dispatch code |
| **Database Architecture** (`ruchi_bazaar`) | **64 / 100** | Needs Optimization | 17 tables structured; FLOAT used instead of DECIMAL; missing compound indexes |
| **Cybersecurity** | **45 / 100** | Critical Risk | Unauthenticated Socket.io rooms, global broadcasts, raw card inputs, plaintext PII |
| **Performance & Scalability** | **60 / 100** | Moderate Bottlenecks | Next.js code splitting good; N+1 query loop, connection pool cap of 10 |
| **Infrastructure & DevOps** | **66 / 100** | Stable with SPOF | Cloudflare Tunnel isolates ports; lacks Redis distributed state & offsite backups |
| **Real-Time Notifications** | **54 / 100** | Insecure | Good socket emission coverage; zero handshake auth, eavesdropping vulnerability |
| **OVERALL PLATFORM SCORE** | **57.7 / 100** | **Grade: C (Immediate Action Required)** |

---

## 2. Platform Identification & Repository Landscape

The inspection surveyed all repositories in `g:\Usama\Usama`:

1. **Ruchi Bazaar Monorepo (`Ruchibazzar-main`) — AUDIT TARGET**:
   - `ruchi` (Port 4000) -> `https://ruchibazaar.in`
   - `admin` (Port 4001) -> `https://admin.ruchibazaar.in`
   - `delivery` (Port 4002) -> `https://delivery.ruchibazaar.in`
   - `mainadmin` (Port 3005) -> `https://mainadmin.ruchibazaar.in`
   - `ruchi-backend` (Port 7000) -> `https://api.ruchibazaar.in`
   - Mobile: `dist-apks`, `dist-aabs`, `ruchibazaar-release.jks`
   - Database: MySQL `ruchi_bazaar` (17 tables)

2. **Ruchi Store (`ruchistore`) — SEPARATE QUICK-COMMERCE WORKSPACE**:
   - Zepto/Blinkit style grocery delivery platform.
   - Frontend on port 3000/3002 (`src/app/shop-owner`, `src/app/delivery`, `src/app/admin`).
   - Backend on port 5001 with active Razorpay integration.
   - Database: MySQL `ruchi_store`.

3. **Ruchi Food Sharing (`Ruchi Food sharing`) — SEPARATE COMMUNITY PLATFORM**:
   - Homemade food sharing pre-order platform.
   - Built on Prisma ORM (not Sequelize).
   - Database: MySQL `ruchi_db`.

---

## 3. Top 5 Critical Vulnerabilities Requiring Immediate Intervention

### 1. Client-Controlled Pricing Vulnerability (P0 — SEC-001)
- **Location:** `ruchi-backend/controllers/order.controller.js` (Lines 279–281)
- **Mechanism:** The backend computes `originalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0)` using prices passed directly in the HTTP request payload without verifying current prices in the database `Dish` table.
- **Impact:** Any user can purchase any food item on the platform for ₹0.01.

### 2. Unauthenticated WebSockets & Global Order Eavesdropping (P0 — SEC-002)
- **Location:** `ruchi-backend/sockets/order.socket.js` (Lines 18–50, 112–114)
- **Mechanism:** Socket.io connections are unauthenticated. Any user can join the `"admin"` room. Furthermore, `io.emit("adminNewOrder", order)` broadcasts every new order with customer name, phone number, address, and total to every connected WebSocket client globally.
- **Impact:** Total loss of customer data privacy and business confidentiality.

### 3. Phantom Credit Card Collection & Direct PCI-DSS Non-Compliance (P0 — SEC-003)
- **Location:** `ruchi/src/app/checkout/page.jsx` (Lines 1831–1899)
- **Mechanism:** The customer checkout page displays input fields asking for raw 16-digit Card Number, CVV, Cardholder Name, and Expiry Date. When submitted, the code **completely discards these values** and charges nothing, sending `paymentMethod: "card"` to the backend.
- **Impact:** Extreme regulatory violation (PCI-DSS); orders arrive marked "Pending/Cash", triggering customer disputes and operational conflict.

### 4. Database Foreign Key Conflict Breaking Delivery Assignment (P0 — DB-002)
- **Location:** `ruchi-backend/models/order.model.js` & `deliveryAssignment.service.js`
- **Mechanism:** `orders.deliveryPartnerId` has a foreign key constraint referencing `deliverypartners.id`. However, `deliverypartners` has **0 rows** in the database, and the assignment service writes `users.id` into the column.
- **Impact:** MySQL rejects assignment updates with foreign key constraint errors (`ER_NO_REFERENCED_ROW_2`), crashing the delivery assignment pipeline.

### 5. Dead Code in Automated Rider Dispatch Engine (P1 — WF-002)
- **Location:** `ruchi-backend/services/deliveryAssignment.service.js`
- **Mechanism:** The nearest-rider automated dispatch engine (`startDeliveryAssignment`) is never called by any endpoint in `order.controller.js`.
- **Impact:** Orders remain stuck in `NOT_ASSIGNED` unless an administrator manually selects a rider from a dropdown in the SuperAdmin console.

---

## 4. Multi-Portal Detailed Audit Findings

### Portal 1 — Customer Storefront (`ruchi`)
- **Status:** Functional with Critical Checkout Security Flaws.
- **Key Findings:**
  - Full SEO architecture with dynamic JSON-LD, sitemap, robots, and 14 legal/policy pages.
  - Cart, address picker, and category navigation function smoothly.
  - **Defect:** Price tampering vulnerability (sends client price to server).
  - **Defect:** Phantom card/CVV form inputs violating PCI-DSS standards.
  - **Defect:** Hardcoded Firebase API credentials in `src/app/firebase.js`.

### Portal 2 — Merchant Partner Panel (`admin`)
- **Status:** Functional with Workflow Gaps.
- **Key Findings:**
  - Responsive kitchen dashboard with sound alerts on new orders.
  - Menu item creation and category filtering operational.
  - **Defect:** Status updates lack Finite State Machine checks (can mark cancelled orders delivered).
  - **Defect:** Shared `"partner"` role with delivery riders causes role ambiguity.

### Portal 3 — Delivery Fleet Portal (`delivery`)
- **Status:** Impaired Operations.
- **Key Findings:**
  - Real-time GPS location updates emitted via WebSockets.
  - Earnings calculation and trip history views implemented.
  - **Defect:** Order completion has **zero OTP verification**.
  - **Defect:** Ratings view returns 100% hardcoded mock data (`overall: 5`).
  - **Defect:** Foreign key constraint mismatch prevents automated assignment.

### Portal 4 — SuperAdmin Console (`mainadmin`)
- **Status:** Mixed Operational / Mock Implementation.
- **Key Findings:**
  - Vendor onboarding approvals, customer status toggles, and payout confirmations operational.
  - Audit logging system tracks actions.
  - **Defect:** 5 core modules (`/fraud`, `/support`, `/notifications`, `/service-zones`, `/settings`) return hardcoded static dummy JSON rows without database persistence.

---

## 5. Prioritized Engineering Roadmap Summary

1. **Sprint 1 (Hours 1–9 | Critical Security):**
   - Server-side price calculation in `POST /api/orders`.
   - Socket.io handshake authentication and elimination of global broadcasts.
   - Removal of raw card inputs and integration of Razorpay standard checkout.

2. **Sprint 2 (Hours 10–21 | Fleet Workflow & Data Integrity):**
   - Align foreign key between `orders` and `deliverypartners`.
   - Connect `startDeliveryAssignment` to order confirmation events.
   - Enforce 4-digit customer delivery OTP on `PUT /api/orders/:id/deliver`.
   - Split user roles into `RESTAURANT_PARTNER` and `DELIVERY_PARTNER`.
   - Implement Finite State Machine on order status transitions.

3. **Sprint 3 (Hours 22–32 | Database Precision & Performance):**
   - Migrate financial columns from `FLOAT` to `DECIMAL(12, 2)`.
   - Mask Aadhaar numbers and encrypt banking PII with AES-256-GCM.
   - Add compound indexes to `orders` table.
   - Fix N+1 query loop in `listDeliveryPartners`.
   - Expand database connection pool to 50.

4. **Sprint 4 (Hours 33–42 | Admin Completion & Disaster Recovery):**
   - Implement dynamic database models for Fraud, Support, Zones, and Settings.
   - Dynamic rider ratings from reviews table.
   - Code-split checkout component.
   - Automated daily offsite database backups to Cloudflare R2 / AWS S3.

---

## 6. Audit Sign-Off & Verification

All audit findings in this report were verified through static code analysis, database schema inspection, and architecture tracing. **Zero production database records, schemas, environment configurations, or running services were modified during this audit.**

Full accompanying technical reports:
- Security Report: [`RUCHI_BAZAAR_SECURITY_REPORT.md`](file:///G:/Usama/Usama/Ruchibazzar-main/Ruchibazzar-main/RUCHI_BAZAAR_SECURITY_REPORT.md)
- Database Report: [`RUCHI_BAZAAR_DATABASE_REPORT.md`](file:///G:/Usama/Usama/Ruchibazzar-main/Ruchibazzar-main/RUCHI_BAZAAR_DATABASE_REPORT.md)
- API Report: [`RUCHI_BAZAAR_API_REPORT.md`](file:///G:/Usama/Usama/Ruchibazzar-main/Ruchibazzar-main/RUCHI_BAZAAR_API_REPORT.md)
- Workflow Report: [`RUCHI_BAZAAR_WORKFLOW_REPORT.md`](file:///G:/Usama/Usama/Ruchibazzar-main/Ruchibazzar-main/RUCHI_BAZAAR_WORKFLOW_REPORT.md)
- Performance Report: [`RUCHI_BAZAAR_PERFORMANCE_REPORT.md`](file:///G:/Usama/Usama/Ruchibazzar-main/Ruchibazzar-main/RUCHI_BAZAAR_PERFORMANCE_REPORT.md)
- Infrastructure Report: [`RUCHI_BAZAAR_INFRASTRUCTURE_REPORT.md`](file:///G:/Usama/Usama/Ruchibazzar-main/Ruchibazzar-main/RUCHI_BAZAAR_INFRASTRUCTURE_REPORT.md)
- Prioritized Fix Roadmap: [`RUCHI_BAZAAR_FIX_ROADMAP.md`](file:///G:/Usama/Usama/Ruchibazzar-main/Ruchibazzar-main/RUCHI_BAZAAR_FIX_ROADMAP.md)
- Issues Spreadsheet: [`RUCHI_BAZAAR_AUDIT_ISSUES.csv`](file:///G:/Usama/Usama/Ruchibazzar-main/Ruchibazzar-main/RUCHI_BAZAAR_AUDIT_ISSUES.csv)
