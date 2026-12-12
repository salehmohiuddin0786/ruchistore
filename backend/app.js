const express = require("express");
const cors = require("cors");
const path = require("path");
const zlib = require("zlib");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");

const { apiLimiter } = require("./middleware/rateLimit.middleware");
const { errorHandler } = require("./middleware/error.middleware");

const app = express();

// Trust reverse proxy (Cloudflare / Nginx) so X-Forwarded-For works with express-rate-limit
app.set("trust proxy", 1);

/*
|--------------------------------------------------------------------------
| Security & Global Middlewares
|--------------------------------------------------------------------------
*/

// Helmet with relaxed resource policy for images
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

const corsOptions = {
  origin: [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    "http://localhost:3003",
    "http://localhost:3004",
    "http://localhost:3005",
    "http://localhost:4007",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
    "http://127.0.0.1:4007",
    "https://store.ruchibazaar.in",
    "http://store.ruchibazaar.in",
    "https://ruchistore.in",
    "https://ruchistore.com",
  ],
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(
  express.json({
    limit: "10mb",
    verify: (req, res, buf) => {
      if (req.originalUrl && req.originalUrl.startsWith("/api/payments/webhook")) {
        req.rawBody = buf;
      }
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

// Async Brotli/Gzip compression for JSON & text responses (> 1KB)
app.use((req, res, next) => {
  const acceptEncoding = req.headers["accept-encoding"] || "";
  if (!/\b(br|gzip)\b/i.test(acceptEncoding)) return next();

  const origJson = res.json.bind(res);
  res.json = (body) => {
    try {
      const payload = JSON.stringify(body);
      if (Buffer.byteLength(payload) < 1024) {
        return origJson(body);
      }
      const useBr = /\bbr\b/i.test(acceptEncoding);
      const compressFn = useBr ? zlib.brotliCompress : zlib.gzip;
      compressFn(payload, (err, compressed) => {
        if (err || res.headersSent) {
          return origJson(body);
        }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader("Content-Encoding", useBr ? "br" : "gzip");
        return res.send(compressed);
      });
      return res;
    } catch {
      return origJson(body);
    }
  };
  next();
});

// Static uploads serving with browser caching
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    maxAge: "7d",
    etag: true,
    immutable: true,
  })
);

// Public catalog short-lived cache headers & in-memory micro-cache (15s TTL)
const apiResponseCache = new Map();
const CACHE_TTL_MS = 15000;

app.use(["/api/products", "/api/categories", "/api/shops", "/api/coupons", "/api/shop-owner", "/api/admin"], (req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    apiResponseCache.clear();
  }
  next();
});

app.use(["/api/categories", "/api/products", "/api/shops", "/api/coupons", "/api/search"], (req, res, next) => {
  if (req.method !== "GET") return next();
  res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");

  const key = req.originalUrl;
  const cached = apiResponseCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    res.setHeader("X-Cache", "HIT");
    return res.json(cached.body);
  }

  const origJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 200 && res.statusCode < 300 && body?.success) {
      if (apiResponseCache.size > 200) apiResponseCache.clear();
      apiResponseCache.set(key, { body, expiresAt: Date.now() + CACHE_TTL_MS });
    }
    res.setHeader("X-Cache", "MISS");
    return origJson(body);
  };
  next();
});

// Global API rate limiting
app.use("/api", apiLimiter);

/*
|--------------------------------------------------------------------------
| Application Routes
|--------------------------------------------------------------------------
*/

app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/users", require("./routes/user.routes"));
app.use("/api/user", require("./routes/user.routes"));
app.use("/api/addresses", require("./routes/address.routes"));

app.use("/api/shops", require("./routes/shop.routes"));
app.use("/api/categories", require("./routes/category.routes"));
app.use("/api/products", require("./routes/product.routes"));
app.use("/api/search", require("./routes/search.routes"));

app.use("/api/cart", require("./routes/cart.routes"));
app.use("/api/coupons", require("./routes/coupon.routes"));

app.use("/api/orders", require("./routes/order.routes"));
app.use("/api/payments", require("./routes/payment.routes"));

app.use("/api/delivery", require("./routes/delivery.routes"));
app.use("/api/shop-owner", require("./routes/shopOwner.routes"));
app.use("/api/inventory", require("./routes/inventory.routes"));
app.use("/api/wholesale", require("./routes/wholesale.routes"));
app.use("/api/purchase-orders", require("./routes/purchaseOrder.routes"));
const { invoiceRouter, settlementRouter, reportRouter } = require("./routes/finance.routes");

app.use("/api/warehouse", require("./routes/warehouse.routes"));
app.use("/api/stock-transfers", require("./routes/stockTransfer.routes"));
app.use("/api/suppliers", require("./routes/supplier.routes"));
app.use("/api/invoices", invoiceRouter);
app.use("/api/settlements", settlementRouter);
app.use("/api/reports", reportRouter);
app.use("/api/finance-erp", require("./routes/financeErp.routes"));
app.use("/api/admin", require("./routes/admin.routes"));

app.use("/api/reviews", require("./routes/reviews.routes"));
app.use("/api/favorites", require("./routes/favorites.routes"));
app.use("/api/notifications", require("./routes/notifications.routes"));
app.use("/api/support", require("./routes/support.routes"));

/*
|--------------------------------------------------------------------------
| Health Check
|--------------------------------------------------------------------------
*/
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "🚀 Ruchi Store Quick-Commerce API is running",
    version: "2.0.0",
    database: "MySQL (XAMPP)",
  });
});

/*
|--------------------------------------------------------------------------
| 404 & Global Error Handler
|--------------------------------------------------------------------------
*/
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint '${req.originalUrl}' not found`,
    code: "NOT_FOUND",
  });
});

app.use(errorHandler);

module.exports = app;
