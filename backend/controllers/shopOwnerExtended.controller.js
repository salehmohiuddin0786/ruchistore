const { Op } = require("sequelize");
const XLSX = require("xlsx");
const {
  Shop,
  Product,
  Order,
  OrderItem,
  User,
  Review,
  ProductReview,
  ShopPayout,
  ShopStaff,
  Notification,
} = require("../models");
const { sequelize } = require("../config/db");
const { AppError, asyncHandler } = require("../middleware/error.middleware");
const { toPaise, toRupees } = require("../utils/money");
const { logAudit } = require("../services/auditService");

const getOwnedShop = async (userId) => {
  const shop = await Shop.findOne({ where: { owner_id: userId } });
  if (!shop) {
    throw new AppError("No shop profile associated with this account", 404, "SHOP_NOT_FOUND");
  }
  return shop;
};

const maskPhone = (phone) => {
  if (!phone) return "-";
  const s = String(phone);
  return s.length > 4 ? `${"*".repeat(Math.max(0, s.length - 4))}${s.slice(-4)}` : s;
};

/**
 * GET /api/shop-owner/analytics?from=&to=&format=
 * Real shop-scoped sales, orders, best-sellers, ratings, and cancellation analytics
 */
const getAnalytics = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const { from, to, format } = req.query;

  const orderWhere = { shop_id: shop.id };
  if (from || to) {
    orderWhere.created_at = {};
    if (from) orderWhere.created_at[Op.gte] = new Date(`${from}T00:00:00.000Z`);
    if (to) orderWhere.created_at[Op.lte] = new Date(`${to}T23:59:59.999Z`);
  }

  const [orders, reviews, payouts, lowStockCount] = await Promise.all([
    Order.findAll({
      where: orderWhere,
      include: [{ model: OrderItem, as: "items" }],
      order: [["created_at", "ASC"]],
    }),
    Review.findAll({ where: { shop_id: shop.id }, order: [["created_at", "DESC"]], limit: 50 }),
    ShopPayout.findAll({ where: { shop_id: shop.id }, order: [["created_at", "DESC"]] }),
    Product.count({
      where: {
        shop_id: shop.id,
        is_available: true,
        stock_quantity: { [Op.lte]: sequelize.col("low_stock_threshold") },
      },
    }),
  ]);

  let totalRevenuePaise = 0;
  let pendingOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;
  const dailyMap = new Map();
  const monthlyMap = new Map();
  const productMap = new Map();

  for (const o of orders) {
    const rawDate = o.createdAt || o.created_at || new Date();
    const dStr = new Date(rawDate).toISOString().slice(0, 10);
    const mStr = dStr.slice(0, 7);
    const status = o.order_status;
    const amtPaise = toPaise(o.subtotal || o.total_amount || 0);

    if (status === "CANCELLED") {
      cancelledOrders++;
      continue;
    }
    if (status === "DELIVERED") completedOrders++;
    else pendingOrders++;

    totalRevenuePaise += amtPaise;

    const dEntry = dailyMap.get(dStr) || { date: dStr, orders: 0, salesPaise: 0 };
    dEntry.orders += 1;
    dEntry.salesPaise += amtPaise;
    dailyMap.set(dStr, dEntry);

    const mEntry = monthlyMap.get(mStr) || { month: mStr, orders: 0, salesPaise: 0 };
    mEntry.orders += 1;
    mEntry.salesPaise += amtPaise;
    monthlyMap.set(mStr, mEntry);

    for (const item of o.items || []) {
      const qty = Number(item.quantity || 0);
      const revPaise = toPaise(item.total_price || Number(item.price || 0) * qty);
      const prev = productMap.get(item.product_id) || {
        productId: item.product_id,
        name: item.product_name || `Product #${item.product_id}`,
        qtySold: 0,
        revenuePaise: 0,
      };
      prev.qtySold += qty;
      prev.revenuePaise += revPaise;
      productMap.set(item.product_id, prev);
    }
  }

  const dailySales = Array.from(dailyMap.values())
    .slice(-14)
    .map((d) => ({ date: d.date, orders: d.orders, sales: toRupees(d.salesPaise) }));
  const monthlySales = Array.from(monthlyMap.values())
    .slice(-6)
    .map((m) => ({ month: m.month, orders: m.orders, sales: toRupees(m.salesPaise) }));
  const bestSellers = Array.from(productMap.values())
    .sort((a, b) => b.qtySold - a.qtySold)
    .slice(0, 10)
    .map((p) => ({ productId: p.productId, name: p.name, qtySold: p.qtySold, revenue: toRupees(p.revenuePaise) }));

  if (format === "xlsx") {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dailySales.length ? dailySales : [{ message: "No sales" }]), "Daily_Sales");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(bestSellers.length ? bestSellers : [{ message: "No products" }]), "Best_Sellers");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="shop_${shop.id}_analytics.xlsx"`);
    return res.send(buf);
  }

  const avgRating = reviews.length
    ? Number((reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length).toFixed(2))
    : Number(shop.rating || 4.8);

  res.json({
    success: true,
    data: {
      summary: {
        totalOrders: orders.length,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        totalRevenue: toRupees(totalRevenuePaise),
        lowStockCount,
        avgRating,
        totalReviews: reviews.length,
        pendingSettlementsCount: payouts.filter((p) => p.status === "PROCESSING" || p.status === "PENDING").length,
      },
      dailySales,
      monthlySales,
      bestSellers,
    },
  });
});

/**
 * GET /api/shop-owner/customers
 * Strictly scoped to orders & reviews of the authenticated owner's shop
 */
const getCustomers = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);

  const [orders, reviews, productReviews] = await Promise.all([
    Order.findAll({
      where: { shop_id: shop.id },
      include: [{ model: User, as: "customer", attributes: ["id", "name", "phone"] }],
      order: [["created_at", "DESC"]],
      limit: 500,
    }),
    Review.findAll({
      where: { shop_id: shop.id },
      include: [{ model: User, as: "user", attributes: ["id", "name"], required: false }],
      order: [["created_at", "DESC"]],
      limit: 50,
    }),
    ProductReview.findAll({
      include: [
        { model: Product, as: "product", where: { shop_id: shop.id }, attributes: ["id", "name"] },
        { model: User, as: "user", attributes: ["id", "name"], required: false },
      ],
      order: [["created_at", "DESC"]],
      limit: 50,
    }),
  ]);

  const customerMap = new Map();
  for (const o of orders) {
    const cid = o.user_id;
    const prev = customerMap.get(cid) || {
      customerId: cid,
      name: o.customer?.name || "Customer",
      phoneMasked: maskPhone(o.customer?.phone),
      orderCount: 0,
      totalSpentPaise: 0,
      lastOrderAt: o.createdAt || o.created_at,
    };
    prev.orderCount += 1;
    if (o.order_status !== "CANCELLED") {
      prev.totalSpentPaise += toPaise(o.total_amount || 0);
    }
    customerMap.set(cid, prev);
  }

  const customers = Array.from(customerMap.values())
    .map((c) => ({ ...c, totalSpent: toRupees(c.totalSpentPaise) }))
    .sort((a, b) => b.totalSpent - a.totalSpent);

  res.json({ success: true, data: { customers, reviews, productReviews } });
});

/**
 * Staff Management (Shop-scoped)
 */
const getStaff = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const staff = await ShopStaff.findAll({ where: { shop_id: shop.id }, order: [["created_at", "DESC"]] });
  res.json({ success: true, data: { staff } });
});

const createStaff = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const { name, phone, email, staffRole = "CASHIER", permissions = [] } = req.body;
  if (!name) throw new AppError("Staff name is required", 400, "MISSING_NAME");
  const member = await ShopStaff.create({
    shop_id: shop.id,
    name: String(name).trim(),
    phone: phone || null,
    email: email || null,
    staff_role: staffRole,
    permissions,
    is_active: true,
  });
  await logAudit({ userId: req.user.id, action: "CREATE_SHOP_STAFF", entityType: "SHOP_STAFF", entityId: member.id, afterData: { shopId: shop.id, staffRole }, req });
  res.status(201).json({ success: true, data: { staffMember: member } });
});

const updateStaff = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const member = await ShopStaff.findOne({ where: { id: req.params.id, shop_id: shop.id } });
  if (!member) throw new AppError("Staff member not found in your shop", 404, "STAFF_NOT_FOUND");
  const { name, phone, email, staffRole, permissions, isActive } = req.body;
  await member.update({
    ...(name !== undefined && { name: String(name).trim() }),
    ...(phone !== undefined && { phone }),
    ...(email !== undefined && { email }),
    ...(staffRole !== undefined && { staff_role: staffRole }),
    ...(permissions !== undefined && { permissions }),
    ...(isActive !== undefined && { is_active: Boolean(isActive) }),
  });
  res.json({ success: true, data: { staffMember: member } });
});

/**
 * GET /api/shop-owner/notifications
 */
const getShopNotifications = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const [pendingOrders, lowStock, payouts, userNotifs] = await Promise.all([
    Order.count({ where: { shop_id: shop.id, order_status: { [Op.in]: ["PLACED", "CONFIRMED", "PACKING"] } } }),
    Product.findAll({
      where: { shop_id: shop.id, is_available: true, stock_quantity: { [Op.lte]: sequelize.col("low_stock_threshold") } },
      attributes: ["id", "name", "stock_quantity"],
      limit: 15,
    }),
    ShopPayout.count({ where: { shop_id: shop.id, status: "APPROVED" } }),
    Notification.findAll({ where: { user_id: req.user.id }, order: [["created_at", "DESC"]], limit: 20 }),
  ]);

  const alerts = [];
  if (pendingOrders > 0) alerts.push({ id: "ord-pend", severity: "info", title: `${pendingOrders} Customer Orders Pending Preparation`, href: "/shop-owner/orders" });
  if (payouts > 0) alerts.push({ id: "pay-app", severity: "success", title: `${payouts} Approved Payout Settlements`, href: "/shop-owner/earnings" });
  for (const p of lowStock) {
    alerts.push({ id: `low-${p.id}`, severity: p.stock_quantity <= 0 ? "critical" : "warning", title: `${p.stock_quantity <= 0 ? "Out of Stock" : "Low Stock (${p.stock_quantity})"}: ${p.name}`, href: "/shop-owner/inventory" });
  }

  res.json({ success: true, data: { alerts, notifications: userNotifs } });
});

module.exports = {
  getAnalytics,
  getCustomers,
  getStaff,
  createStaff,
  updateStaff,
  getShopNotifications,
};
