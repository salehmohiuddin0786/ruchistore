# RUCHI STORE — ROLE PERMISSION MATRIX

| Role | Storefront (B2C) | Shop B2C + B2B | Delivery (B2C) | Warehouse Ops | Finance & P&L | Super Admin |
|---|---|---|---|---|---|---|
| `CUSTOMER` | Full (Retail only) | Denied (`403`) | Denied (`403`) | Denied (`403`) | Denied (`403`) | Denied (`403`) |
| `SHOP_OWNER` | View | Own Shop Only | Denied (`403`) | Denied (`403`) | Own Invoices Only | Denied (`403`) |
| `DELIVERY_PARTNER` | View | Denied (`403`) | Assigned Only | Denied (`403`) | Denied (`403`) | Denied (`403`) |
| `WAREHOUSE_STAFF` | Denied | Denied | Denied (`403`) | Full Warehouse | Denied (`403`) | Denied (`403`) |
| `FINANCE_ADMIN` | Denied | View B2B POs | Denied (`403`) | Denied (`403`) | Full Finance/P&L | Scoped Finance Only |
| `ADMIN` | Full | Full | Full | Full | Full | Full |

*Demo tokens (`isDemo: true`) inherit their role's exact permissions and are additionally blocked from `DELETE` requests (`403 DEMO_DELETE_FORBIDDEN`).*
