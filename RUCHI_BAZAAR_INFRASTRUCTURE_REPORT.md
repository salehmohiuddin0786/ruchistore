# RUCHI BAZAAR — INFRASTRUCTURE, DEVOPS & HOSTING AUDIT REPORT
**Target Domains & Service Endpoints:**
- Customer Web: `https://ruchibazaar.in` (Port 4000)
- Partner Portal: `https://admin.ruchibazaar.in` (Port 4001)
- Delivery Fleet Portal: `https://delivery.ruchibazaar.in` (Port 4002)
- SuperAdmin Dashboard: `https://mainadmin.ruchibazaar.in` (Port 3005)
- Backend REST / WebSocket API: `https://api.ruchibazaar.in` (Port 7000)

**Infrastructure Architecture:** Linux / Ubuntu Production Host, Cloudflare Tunnel (cloudflared), Reverse Proxy, PM2 Process Manager, MySQL 8 Database  
**Audit Mode:** Configuration Review, Topology Mapping & Failure Resilience Analysis  
**Overall Infrastructure Score:** **66 / 100**

---

## 1. Executive Summary
The Ruchi Bazaar infrastructure utilizes a segmented micro-portal architecture. Each portal is built as an independent Next.js application bound to an isolated local port, fronted by Cloudflare Tunnel terminating SSL at the edge. The backend API runs as an Express/Sequelize microservice on port 7000, connected to a local MySQL instance.

The architecture provides strong domain isolation (e.g. issues on the customer storefront cannot directly crash the admin panel or backend). However, critical single-point-of-failure (SPOF) risks exist:
1. **Lack of Distributed State Storage**: In-memory dispatch queues and rate limits prevent clustering.
2. **Database Single Point of Failure**: Local MySQL instance without automated read replicas or point-in-time recovery (PITR) backups.
3. **Missing Health Check Probes**: Cloudflare Tunnel lacks automated failover or status monitoring endpoints.
4. **No Automated Disaster Recovery Automation**: Lack of offsite database replication.

---

## 2. Port & Service Topology

```
+-----------------------------------------------------------------------------------------+
|                                  CLOUDFLARE EDGE (SSL/TLS)                              |
+-----------------------------------------------------------------------------------------+
       |                           |                          |                     |
https://ruchibazaar.in    https://admin.ruchibazaar.in   https://delivery...  https://api...
       |                           |                          |                     |
+-----------------------------------------------------------------------------------------+
|                              UBUNTU PRODUCTION SERVER / HOST                            |
|                                                                                         |
|  [ Cloudflare Tunnel Client (cloudflared) ]                                             |
|        |                         |                          |                     |
|        v                         v                          v                     v
|  Local Port 4000           Local Port 4001            Local Port 4002       Local Port 7000
|  (Customer Storefront)     (Merchant Dashboard)       (Delivery Fleet App)  (Express API)
|                                                                                   |
|                                                                                   v
|                                                                          [ Local MySQL 8.0 ]
|                                                                          (ruchi_bazaar DB)
+-----------------------------------------------------------------------------------------+
```

| Subdomain | Public URL | Internal Port | Technology | Process Manager |
|---|---|---|---|---|
| Apex / Web | `https://ruchibazaar.in` | 4000 | Next.js 16 (Customer Storefront) | PM2 |
| Admin / Partner | `https://admin.ruchibazaar.in` | 4001 | Next.js 16 (Restaurant Portal) | PM2 |
| Delivery | `https://delivery.ruchibazaar.in` | 4002 | Next.js 16 (Fleet Rider Portal) | PM2 |
| MainAdmin | `https://mainadmin.ruchibazaar.in` | 3005 | Next.js 16 (SuperAdmin Console) | PM2 |
| API | `https://api.ruchibazaar.in` | 7000 | Express 5 / Socket.io / Node.js | PM2 |
| Database | Internal Only | 3306 | MySQL 8.0 (`ruchi_bazaar`) | systemd |

---

## 3. Infrastructure Resilience & Failure Modes Analysis

### 3.1 Backend Process Crash Resilience
- **Current Behavior:**
  If an unhandled exception or memory leak terminates the Node process on port 7000, PM2 automatically restarts the process (`autorestart: true`).
- **Defects & Gaps:**
  1. Because active delivery candidate dispatch queues (`sessions = new Map()`) are kept in RAM, **any crash or restart immediately destroys all active 30-second timers**. Orders currently in `ASSIGNING` will remain stuck in `ASSIGNING` indefinitely.
  2. Active WebSocket connections to Socket.io drop. While client frontends attempt reconnection, no persistent message buffer exists, causing dropped order notifications during the restart window.
- **Recommendation:**
  Implement Redis pub/sub and state persistence so process restarts resume pending dispatch sessions transparently.

---

### 3.2 Database Disconnection Resilience
- **Current Behavior:**
  In `ruchi-backend/server.js`, `connectDB()` is executed on startup. If MySQL is unreachable, `process.exit(1)` terminates the server.
  In `ruchi-backend/config/db.js`, Sequelize connection pool is configured with `acquire: 30000ms`.
- **Defects & Gaps:**
  If MySQL restarts or drops temporarily while the backend is running, individual route queries fail with `SequelizeConnectionRefusedError` or `TimeoutError`. The backend remains alive, returning 500 errors to customers.
- **Recommendation:**
  Implement an automated retry connection strategy with exponential backoff on transient database disconnects.

---

### 3.3 Cloudflare Tunnel Resilience
- **Current Behavior:**
  Traffic is routed over outbound `cloudflared` HTTPS tunnels without requiring inbound open firewall ports (ports 80/443 closed to public direct IP).
- **Defects & Gaps:**
  If the `cloudflared` daemon restarts or loses internet connectivity, all domains return Cloudflare 502/1033 errors. There is no secondary fallback ingress or health-check monitor notifying operators.
- **Recommendation:**
  Configure systemd watchdog for `cloudflared` service and set up an external uptime monitor (e.g. UptimeKuma or BetterUptime) alerting engineers via Telegram/SMS if any portal fails to return HTTP 200 within 60 seconds.

---

### 3.4 Backup & Disaster Recovery Strategy
- **Current State:**
  Two SQL snapshot files exist in the repository root:
  - `database_seed.sql`
  - `ruchi_bazaar_clean_superadmin_only.sql`
  However, there is no automated daily cron script dumping the live `ruchi_bazaar` database to secure, encrypted, offsite cloud storage (e.g. AWS S3 / Cloudflare R2 / Google Cloud Storage).
- **Business Risk:**
  In the event of hardware disk corruption, ransomware, or accidental VM deletion, all production customer records, merchant accounts, order histories, and financial settlement logs would be permanently lost.
- **Recommendation:**
  Set up an automated daily backup cron:
  ```bash
  # Daily encrypted MySQL dump to Cloudflare R2 / S3
  mysqldump -u root -p ruchi_bazaar --single-transaction --quick | gzip | gpg -c | rclone copy - r2:ruchibazaar-backups/$(date +%Y-%m-%d).sql.gz.gpg
  ```

---

## 4. Operational Best Practices Checklist

| Check | Status | Notes |
|---|---|---|
| Outbound Tunnel Ingress | ✅ Pass | Cloudflare Tunnel prevents direct IP exposure |
| Reverse Proxy Protocol Trust | ✅ Pass | `app.set("trust proxy", 1)` enabled |
| Environment Variable Separation | ✅ Pass | Portals use separate `.env.local` files |
| SSL / TLS Encryption | ✅ Pass | Managed at Cloudflare edge |
| Automated Database Backups | ❌ Fail | No automated offsite backup cron detected |
| Centralized Log Aggregation | ❌ Fail | Logs written locally; no Datadog/ELK/Loki |
| Redis Shared State Storage | ❌ Fail | In-memory session and rate-limit storage |
| Database Connection Pooling | ⚠️ Warning | Capped at 10 connections; needs expansion |
