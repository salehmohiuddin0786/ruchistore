# RUCHI BAZAAR — BACKEND & REST API AUDIT REPORT
**Target Service:** `https://api.ruchibazaar.in` (`ruchi-backend`)  
**Framework:** Express.js 5.2.1 / Node.js 20+  
**ORM:** Sequelize v6.37.7 (MySQL 8)  
**Real-Time Engine:** Socket.io v4.8.3  
**Audit Mode:** Complete Route & Controller Code Inspection  
**Overall Backend/API Score:** **58 / 100**

---

## 1. Executive Summary
The Ruchi Bazaar backend provides a structured REST API organized across dedicated route and controller domains. It incorporates Helmet security headers, CORS origin whitelisting, IP-based express rate-limiting, and standard JSON response envelopes (`{ success, data, message }`).

However, the API audit revealed significant business logic omissions, missing server-side input validations, phantom endpoints, and dead assignment code that impact production reliability and transaction security.

---

## 2. API Route & Security Inventory

### 2.1 Authentication (`/api/auth`)
| Method | Endpoint | Auth | Role | Validation | Primary Function | Audit Finding |
|---|---|---|---|---|---|---|
| `POST` | `/api/auth/register` | Public | None | Phone regex, Email, Name | Customer / Partner registration | Admin registration correctly prohibited |
| `POST` | `/api/auth/login` | Public | None | Email, Password | Password-based login | Checks `isActive`; returns 7-day JWT |
| `POST` | `/api/auth/google` | Public | None | Firebase ID Token | Google OAuth for customers | Verifies Google token via Firebase API |
| `POST` | `/api/auth/google-portal` | Public | None | Firebase ID Token | Google OAuth for merchants/admins | Checks existing admin/partner account |
| `POST` | `/api/auth/login-partner` | Public | None | Email, Password | Merchant partner login | Enforces `restaurant.isApproved` check |
| `POST` | `/api/auth/signup-mainadmin`| Public | None | Code, Email, Phone | SuperAdmin account creation | Protected by `MAINADMIN_SIGNUP_CODE` |
| `POST` | `/api/auth/login-mainadmin` | Public | None | Email, Password | SuperAdmin login | Restricts to `role: "admin"` |

---

### 2.2 Orders & Checkout (`/api/orders`)
| Method | Endpoint | Auth | Role | Validation | Primary Function | Audit Finding |
|---|---|---|---|---|---|---|
| `POST` | `/api/orders` | `protect` | `customer` | Items array, Address, Restaurant ID | Create new customer order | **CRITICAL BUG:** Client controls item prices. Backend trusts `item.price` without checking DB. |
| `GET` | `/api/orders/user` | `protect` | `customer` | None | Fetch logged-in user order history | Scoped to `req.user.id` |
| `GET` | `/api/orders/my-orders` | `protect` | `customer` | None | Alias for user orders | Scoped to `req.user.id` |
| `GET` | `/api/orders/restaurant/:id` | `protect` | `admin`, `partner` | Restaurant ID | Fetch merchant incoming orders | Checks `restaurant.ownerId === req.user.id` |
| `GET` | `/api/orders/:id` | `protect` | Any | Order ID | Fetch single order details | Multi-tenant ownership check verified |
| `PUT` | `/api/orders/:id/status` | `protect` | `admin`, `partner` | None | Update order status | **HIGH DEFECT:** No state transition validation (can jump pending -> delivered). |
| `PUT` | `/api/orders/:id/assign` | `protect` | `admin` | DeliveryPartnerId | Manually assign rider to order | Requires manual admin intervention |
| `GET` | `/api/orders/delivery/my-orders`| `protect` | `partner`, `delivery`| None | Fetch assigned rider orders | Scoped to rider IDs |
| `POST` | `/api/orders/:id/delivery/accept`| `protect`| `partner`, `delivery`| Order ID | Rider accepts delivery request | Uses optimistic concurrency lock |
| `POST` | `/api/orders/:id/delivery/reject`| `protect`| `partner`, `delivery`| Order ID | Rider rejects delivery request | Triggers next candidate in queue |
| `PUT` | `/api/orders/:id/pick` | `protect` | `partner`, `delivery`| Order ID | Rider marks order picked up | Updates `pickedAt = new Date()` |
| `PUT` | `/api/orders/:id/start` | `protect` | `partner`, `delivery`| Order ID | Rider marks out for delivery | Updates status to `ON_THE_WAY` |
| `PUT` | `/api/orders/:id/deliver`| `protect` | `partner`, `delivery`| Order ID | Rider marks order delivered | **HIGH DEFECT:** Zero OTP verification required from customer |
| `PUT` | `/api/orders/:id/location` | `protect` | `partner`, `delivery`| Lat, Lng | Live rider GPS coordinates | Emits socket location update |

---

### 2.3 Delivery Fleet Management (`/api/delivery-partner` & `/api/delivery`)
| Method | Endpoint | Auth | Role | Validation | Primary Function | Audit Finding |
|---|---|---|---|---|---|---|
| `POST` | `/api/delivery-partner/signup` | Public | None | Full KYC Fields, Phone | Rider self-onboarding | Creates unverified record (`isVerified: false`) |
| `POST` | `/api/delivery-partner/login` | Public | None | Phone/Email, Password | Rider password login | **DEFECT:** Does not check KYC verification status before granting token |
| `POST` | `/api/delivery-partner/google` | Public | None | Firebase ID Token | Rider Google OAuth login | Links by email/phone |
| `GET` | `/api/delivery-partner/available` | `protect` | `admin`, `partner` | None | List available riders | **N+1 Query:** Fires separate user query for every rider |
| `GET` | `/api/delivery/dashboard` | `protect` | `partner`, `delivery` | None | Rider dashboard stats & orders | Aggregates active deliveries |
| `GET` | `/api/delivery/history` | `protect` | `partner`, `delivery` | None | Past delivered orders | Scoped to delivered status |
| `GET` | `/api/delivery/earnings` | `protect` | `partner`, `delivery` | None | Rider earnings ledger | Calculates daily/weekly totals |
| `GET` | `/api/delivery/ratings` | `protect` | `partner`, `delivery` | None | Rider feedback & ratings | **DEFECT:** Returns 100% hardcoded 5-star mock ratings |
| `PUT` | `/api/delivery/availability` | `protect` | `partner`, `delivery` | `isAvailable` (bool) | Toggle online/offline status | Updates both `users` and `deliverypartners` |

---

### 2.4 SuperAdmin Control Center (`/api/mainadmin`)
| Method | Endpoint | Auth | Role | Validation | Primary Function | Audit Finding |
|---|---|---|---|---|---|---|
| `GET` | `/api/mainadmin/dashboard` | `protect` | `admin` | None | Systemwide overview metrics | Queries live orders and restaurants |
| `GET` | `/api/mainadmin/restaurants` | `protect` | `admin` | None | List all restaurants | Filterable by status |
| `PATCH`| `/api/mainadmin/restaurants/:id/approval`| `protect`| `admin` | `isApproved` (bool) | Approve or suspend vendor | Updates restaurant approval status |
| `GET` | `/api/mainadmin/customers` | `protect` | `admin` | None | List customer accounts | Returns customers with order metrics |
| `PATCH`| `/api/mainadmin/customers/:id/status`| `protect` | `admin` | `isActive` (bool) | Block or unblock customer | Updates user active flag |
| `GET` | `/api/mainadmin/delivery-partners`| `protect` | `admin` | None | List delivery fleet riders | KYC review queue |
| `PATCH`| `/api/mainadmin/delivery-partners/:id/verification`| `protect`| `admin`| `isVerified`, `kycStatus`| Approve or reject rider KYC | Updates partner verification |
| `GET` | `/api/mainadmin/orders` | `protect` | `admin` | None | System-wide order ledger | Multi-vendor order viewer |
| `GET` | `/api/mainadmin/payments` | `protect` | `admin` | None | Payment ledger | Reads from `Payments` table |
| `GET` | `/api/mainadmin/payouts` | `protect` | `admin` | None | Payout requests & settlements | Vendor withdrawal ledger |
| `GET` | `/api/mainadmin/earnings` | `protect` | `admin` | None | Platform commission ledger | Reads from `Earnings` table |
| `GET` | `/api/mainadmin/gst` | `protect` | `admin` | None | Tax liability reporting | Aggregates tax breakdown |
| `GET` | `/api/mainadmin/audit-logs` | `protect` | `admin` | None | Administrative action log | Reads from `AuditLogs` table |
| `GET` | `/api/mainadmin/fraud` | `protect` | `admin` | None | Fraud management module | **MOCK:** Returns static hardcoded JSON array |
| `GET` | `/api/mainadmin/support` | `protect` | `admin` | None | Support tickets module | **MOCK:** Returns static hardcoded dummy ticket |
| `GET` | `/api/mainadmin/notifications` | `protect` | `admin` | None | System notification campaigns| **MOCK:** Returns static hardcoded dummy rows |
| `GET` | `/api/mainadmin/service-zones` | `protect` | `admin` | None | Geo-fenced service areas | **MOCK:** Returns static hardcoded zone string |
| `GET` | `/api/mainadmin/settings` | `protect` | `admin` | None | Platform settings | **MOCK:** Returns static hardcoded setting strings |

---

## 3. Critical API Flaws & Defect Analysis

### 1. Client-Controlled Pricing in `POST /api/orders`
The request payload accepts `{ items: [{ dishId, quantity, price }] }`. The controller computes order totals using `item.price` supplied by the caller without cross-checking against the database `Dish` table price.
- **Severity:** P0 (Critical)
- **Fix:** Accept only `dishId` and `quantity`. Fetch `Dish` records from database and calculate all subtotal, commission, and tax amounts server-side.

### 2. Disconnected Delivery Auto-Dispatch Engine
The delivery assignment engine (`services/deliveryAssignment.service.js`) contains distance-based nearest-rider calculation with a 30-second countdown timer. However, **`startDeliveryAssignment(orderId)` is never invoked anywhere in `createOrder` or `updateOrderStatus`**.
- **Severity:** P1 (High)
- **Fix:** Call `startDeliveryAssignment(order.id)` when a merchant marks an order as `confirmed` or `ready`.

### 3. Missing Delivery Completion OTP
`PUT /api/orders/:id/deliver` marks an order as delivered without demanding any one-time delivery verification password (OTP).
- **Severity:** P1 (High)
- **Fix:** Generate a 4-digit OTP upon order creation (`order.deliveryOtp`). Require `deliveryOtp` in the body of `PUT /api/orders/:id/deliver` before marking the order as delivered.

### 4. Hardcoded Mock Responses in MainAdmin Modules
Five administrative endpoints (`/fraud`, `/support`, `/notifications`, `/service-zones`, `/settings`) return hardcoded static arrays via `getStaticModule`.
- **Severity:** P2 (Medium)
- **Fix:** Implement dedicated database models (`FraudCase`, `SupportTicket`, `ServiceZone`, `SystemSetting`) and dynamic CRUD endpoints.
