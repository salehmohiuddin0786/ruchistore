const {
  StockTransfer,
  StockTransferItem,
  Shop,
  Warehouse,
  DeliveryPartner,
  User,
  IntegrationEvent,
  InventoryBalance,
  FinanceTransaction,
} = require("../models");
const { sequelize } = require("../config/db");
const { AppError, asyncHandler } = require("../middleware/error.middleware");
const transferService = require("../services/stockTransferService");
const { retryOutboxEvent } = require("../services/eventOutboxService");

const getOwnedShop = async (userId) => {
  const shop = await Shop.findOne({ where: { owner_id: userId } });
  if (!shop) throw new AppError("No shop profile associated with this account", 404, "SHOP_NOT_FOUND");
  return shop;
};

const listTransfers = asyncHandler(async (req, res) => {
  const where = {};
  if (req.user.role === "SHOP_OWNER") {
    const shop = await getOwnedShop(req.user.id);
    where.shop_id = shop.id;
  } else if (req.user.role === "DELIVERY_PARTNER") {
    const dp = await DeliveryPartner.findOne({ where: { user_id: req.user.id } });
    if (!dp) return res.json({ success: true, data: { transfers: [] } });
    where.delivery_partner_id = dp.id;
  }

  if (req.query.status) where.status = req.query.status;

  const transfers = await StockTransfer.findAll({
    where,
    include: [
      { model: StockTransferItem, as: "items" },
      { model: Shop, as: "shop", attributes: ["id", "name", "phone", "address"] },
      { model: Warehouse, as: "warehouse", attributes: ["id", "name", "code"] },
      {
        model: DeliveryPartner,
        as: "deliveryPartner",
        include: [{ model: User, as: "user", attributes: ["id", "name", "phone"] }],
        required: false,
      },
    ],
    order: [["created_at", "DESC"]],
    limit: 100,
  });

  res.json({ success: true, data: { transfers } });
});

const requestTransfer = asyncHandler(async (req, res) => {
  const shop = req.user.role === "SHOP_OWNER" ? await getOwnedShop(req.user.id) : await Shop.findByPk(req.body.shopId);
  if (!shop) throw new AppError("Valid shop is required", 400, "SHOP_REQUIRED");
  const transfer = await transferService.createTransferRequest({
    shopId: shop.id,
    userId: req.user.id,
    items: req.body.items,
    notes: req.body.notes,
    req,
  });
  res.status(201).json({ success: true, data: { transfer } });
});

const reviewTransfer = asyncHandler(async (req, res) => {
  const transfer = await transferService.reviewTransferRequest({
    transferId: req.params.id,
    decision: req.body.decision,
    approvedItems: req.body.approvedItems,
    reason: req.body.reason,
    userId: req.user.id,
    req,
  });
  res.json({ success: true, data: { transfer } });
});

const dispatchTransfer = asyncHandler(async (req, res) => {
  const transfer = await transferService.dispatchTransfer({
    transferId: req.params.id,
    deliveryPartnerId: req.body.deliveryPartnerId,
    notes: req.body.notes,
    userId: req.user.id,
    req,
  });
  res.json({ success: true, data: { transfer } });
});

const updateDelivery = asyncHandler(async (req, res) => {
  if (req.user.role === "DELIVERY_PARTNER") {
    const dp = await DeliveryPartner.findOne({ where: { user_id: req.user.id } });
    const tr = await StockTransfer.findByPk(req.params.id);
    if (!tr || !dp || tr.delivery_partner_id !== dp.id) {
      throw new AppError("You are not assigned to this stock transfer delivery", 403, "FORBIDDEN");
    }
  }

  const result = await transferService.confirmTransferDelivery({
    transferId: req.params.id,
    deliveryStatus: req.body.deliveryStatus,
    itemReceipts: req.body.itemReceipts,
    recipientName: req.body.recipientName,
    proofOfDeliveryUrl: req.body.proofOfDeliveryUrl,
    remarks: req.body.remarks,
    userId: req.user.id,
    req,
  });
  res.json({
    success: true,
    data: result,
    message: result.duplicatePrevented
      ? "Duplicate delivery confirmation ignored (shop stock already synchronized)"
      : "Delivery status updated",
  });
});

const getIntegrationHealth = asyncHandler(async (req, res) => {
  const t0 = Date.now();
  await sequelize.authenticate();
  const dbLatencyMs = Date.now() - t0;

  const [
    totalEvents,
    failedEvents,
    pendingTransfers,
    inTransitTransfers,
    deliveredTransfers,
    warehouseBalances,
    shopBalances,
    postedFinanceTx,
    recentEvents,
  ] = await Promise.all([
    IntegrationEvent.count(),
    IntegrationEvent.count({ where: { status: ["FAILED", "DEAD_LETTER"] } }),
    StockTransfer.count({ where: { status: ["PENDING", "APPROVED", "PREPARING", "READY_FOR_DISPATCH"] } }),
    StockTransfer.count({ where: { status: ["DISPATCHED", "IN_TRANSIT", "ARRIVED"] } }),
    StockTransfer.count({ where: { status: ["DELIVERED", "PARTIALLY_DELIVERED"] } }),
    InventoryBalance.count({ where: { owner_type: "WAREHOUSE" } }),
    InventoryBalance.count({ where: { owner_type: "SHOP" } }),
    FinanceTransaction.count({ where: { status: "POSTED" } }),
    IntegrationEvent.findAll({ order: [["created_at", "DESC"]], limit: 25 }),
  ]);

  res.json({
    success: true,
    data: {
      portals: {
        customer: "ONLINE",
        shopOwner: "ONLINE",
        warehouse: "ONLINE",
        delivery: "ONLINE",
        finance: "ONLINE",
        superAdmin: "ONLINE",
      },
      database: { status: "CONNECTED", latencyMs: dbLatencyMs },
      metrics: {
        totalEvents,
        failedEvents,
        pendingTransfers,
        inTransitTransfers,
        deliveredTransfers,
        warehouseBalances,
        shopBalances,
        postedFinanceTx,
      },
      recentEvents,
    },
  });
});

const retryEvent = asyncHandler(async (req, res) => {
  const evt = await retryOutboxEvent(req.params.id);
  if (!evt) throw new AppError("Integration event not found", 404, "EVENT_NOT_FOUND");
  res.json({ success: true, data: { event: evt } });
});

module.exports = {
  listTransfers,
  requestTransfer,
  reviewTransfer,
  dispatchTransfer,
  updateDelivery,
  getIntegrationHealth,
  retryEvent,
};
