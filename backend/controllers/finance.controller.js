const { Op } = require("sequelize");
const {
  Invoice,
  Order,
  OrderItem,
  PurchaseOrder,
  PurchaseOrderItem,
  Shop,
  ShopPayout,
  Refund,
  DeliveryEarning,
  CreditAccount,
  CreditTransaction,
  AuditLog,
} = require("../models");
const { sequelize } = require("../config/db");
const { AppError, asyncHandler } = require("../middleware/error.middleware");
const { toPaise, toRupees } = require("../utils/money");
const { logAudit } = require("../services/auditService");

/**
 * Pure P&L calculator in integer paise.
 * Separates Gross Sales, Discounts, Tax, Refunds, COGS, Commissions, Delivery Expenses, Gross Margin & Net Profit.
 */
const computePnlMetrics = ({ b2cOrders = [], b2bOrders = [], refunds = [], deliveryEarnings = [] }) => {
  let b2cGrossPaise = 0;
  let b2cDiscountPaise = 0;
  let b2cTaxPaise = 0;
  let b2cCommissionPaise = 0;
  let b2cCogsPaise = 0;

  for (const o of b2cOrders) {
    const subPaise = toPaise(o.subtotal || o.total_amount || 0);
    b2cGrossPaise += subPaise;
    b2cDiscountPaise += toPaise(o.discount || 0);
    b2cTaxPaise += toPaise(o.tax || 0);
    const commRate = Number(o.shop?.commission_percentage ?? 10);
    b2cCommissionPaise += Math.round((subPaise * commRate) / 100);

    for (const item of o.items || []) {
      if (item.cost_price !== null && item.cost_price !== undefined) {
        b2cCogsPaise += toPaise(item.cost_price) * Number(item.quantity || 0);
      }
    }
  }

  let b2bGrossPaise = 0;
  let b2bDiscountPaise = 0;
  let b2bTaxPaise = 0;
  for (const po of b2bOrders) {
    b2bGrossPaise += toPaise(po.subtotal || 0);
    b2bDiscountPaise += toPaise(po.bulk_discount || 0);
    b2bTaxPaise += toPaise(po.tax_amount || 0);
  }

  const refundsPaise = refunds.reduce((sum, r) => sum + toPaise(r.amount || 0), 0);
  const deliveryExpensePaise = deliveryEarnings.reduce((sum, d) => sum + toPaise(d.amount || 0), 0);

  const totalGrossSalesPaise = b2cGrossPaise + b2bGrossPaise;
  const totalDiscountsPaise = b2cDiscountPaise + b2bDiscountPaise;
  const totalTaxPaise = b2cTaxPaise + b2bTaxPaise;
  const netSalesPaise = Math.max(0, totalGrossSalesPaise - totalDiscountsPaise - refundsPaise);
  const grossMarginPaise = netSalesPaise - b2cCogsPaise;
  const netProfitPaise = grossMarginPaise - deliveryExpensePaise;

  return {
    b2cGrossSales: toRupees(b2cGrossPaise),
    b2bGrossSales: toRupees(b2bGrossPaise),
    totalGrossSales: toRupees(totalGrossSalesPaise),
    totalDiscounts: toRupees(totalDiscountsPaise),
    totalTaxCollected: toRupees(totalTaxPaise),
    totalRefunds: toRupees(refundsPaise),
    netSales: toRupees(netSalesPaise),
    cogs: toRupees(b2cCogsPaise),
    platformCommissions: toRupees(b2cCommissionPaise),
    deliveryExpenses: toRupees(deliveryExpensePaise),
    grossMargin: toRupees(grossMarginPaise),
    netProfit: toRupees(netProfitPaise),
  };
};

/**
 * GET /api/invoices/:type/:id
 */
const getOrGenerateInvoice = asyncHandler(async (req, res) => {
  const type = String(req.params.type || "").toUpperCase();
  const targetId = Number(req.params.id);
  if (!["B2C", "B2B"].includes(type) || !targetId) {
    throw new AppError("Valid invoice type (B2C|B2B) and ID are required", 400, "INVALID_INVOICE_REQUEST");
  }

  let invoice;
  if (type === "B2C") {
    const order = await Order.findByPk(targetId, { include: [{ model: OrderItem, as: "items" }, { model: Shop, as: "shop" }] });
    if (!order) throw new AppError("Order not found", 404, "ORDER_NOT_FOUND");
    if (req.user.role === "CUSTOMER" && order.user_id !== req.user.id) {
      throw new AppError("Access denied to another customer's invoice", 403, "FORBIDDEN");
    }
    if (req.user.role === "SHOP_OWNER") {
      const shop = await Shop.findOne({ where: { owner_id: req.user.id } });
      if (!shop || order.shop_id !== shop.id) throw new AppError("Access denied", 403, "FORBIDDEN");
    }

    const [inv] = await Invoice.findOrCreate({
      where: { invoice_type: "B2C", order_id: order.id },
      defaults: {
        invoice_number: `INV-B2C-${order.order_number}`,
        shop_id: order.shop_id,
        user_id: order.user_id,
        subtotal: order.subtotal,
        discount_amount: order.discount || 0,
        tax_amount: order.tax || 0,
        shipping_amount: order.delivery_fee || 0,
        total_amount: order.total_amount,
        status: order.payment_status === "PAID" ? "PAID" : "ISSUED",
      },
    });
    invoice = inv;
  } else {
    if (req.user.role === "CUSTOMER") {
      throw new AppError("Customers cannot access B2B invoices", 403, "FORBIDDEN");
    }
    const po = await PurchaseOrder.findByPk(targetId, { include: [{ model: PurchaseOrderItem, as: "items" }, { model: Shop, as: "shop" }] });
    if (!po) throw new AppError("Purchase order not found", 404, "PO_NOT_FOUND");
    if (req.user.role === "SHOP_OWNER") {
      const shop = await Shop.findOne({ where: { owner_id: req.user.id } });
      if (!shop || po.shop_id !== shop.id) throw new AppError("Access denied", 403, "FORBIDDEN");
    }

    const [inv] = await Invoice.findOrCreate({
      where: { invoice_type: "B2B", purchase_order_id: po.id },
      defaults: {
        invoice_number: `INV-B2B-${po.po_number}`,
        shop_id: po.shop_id,
        user_id: po.created_by_user_id,
        subtotal: po.subtotal,
        discount_amount: po.bulk_discount || 0,
        tax_amount: po.tax_amount || 0,
        shipping_amount: po.shipping_charge || 0,
        total_amount: po.total_amount,
        status: po.payment_status === "PAID" ? "PAID" : "ISSUED",
      },
    });
    invoice = inv;
  }

  res.json({ success: true, data: { invoice } });
});

/**
 * GET /api/settlements
 */
const getSettlements = asyncHandler(async (req, res) => {
  const payouts = await ShopPayout.findAll({
    include: [{ model: Shop, as: "shop", attributes: ["id", "name", "phone"] }],
    order: [["created_at", "DESC"]],
  });
  res.json({ success: true, data: { settlements: payouts } });
});

/**
 * POST /api/settlements/:id/approve
 */
const approveSettlement = asyncHandler(async (req, res) => {
  const payout = await ShopPayout.findByPk(req.params.id);
  if (!payout) throw new AppError("Settlement request not found", 404, "SETTLEMENT_NOT_FOUND");
  if (payout.status !== "PROCESSING") {
    throw new AppError(`Settlement is already ${payout.status}`, 400, "INVALID_STATE");
  }

  const before = payout.toJSON();
  await payout.update({ status: "COMPLETED" });
  await logAudit({
    actorId: req.user.id,
    role: req.user.role,
    action: "APPROVE_SHOP_SETTLEMENT",
    entityType: "ShopPayout",
    entityId: payout.id,
    before,
    after: payout.toJSON(),
    ip: req.ip,
  });

  res.json({ success: true, message: `Settlement ${payout.reference_id} marked COMPLETED`, data: { settlement: payout } });
});

/**
 * GET /api/settlements/credit-accounts
 */
const getCreditAccounts = asyncHandler(async (req, res) => {
  const accounts = await CreditAccount.findAll({
    include: [{ model: Shop, as: "shop", attributes: ["id", "name", "phone"] }],
    order: [["updated_at", "DESC"]],
  });
  res.json({ success: true, data: { creditAccounts: accounts } });
});

/**
 * POST /api/settlements/credit-accounts/:shopId
 */
const upsertCreditAccount = asyncHandler(async (req, res) => {
  const { creditLimit, isApproved = true, paymentTermsDays = 15 } = req.body;
  const shop = await Shop.findByPk(req.params.shopId);
  if (!shop) throw new AppError("Shop not found", 404, "SHOP_NOT_FOUND");

  const transaction = await sequelize.transaction();
  let account;
  try {
    const [acc, created] = await CreditAccount.findOrCreate({
      where: { shop_id: shop.id },
      defaults: {
        credit_limit: creditLimit || 0,
        used_balance: 0,
        is_approved: Boolean(isApproved),
        payment_terms_days: paymentTermsDays,
        approved_by_id: req.user.id,
      },
      transaction,
    });
    if (!created) {
      await acc.update(
        {
          credit_limit: creditLimit !== undefined ? creditLimit : acc.credit_limit,
          is_approved: Boolean(isApproved),
          payment_terms_days: paymentTermsDays,
          approved_by_id: req.user.id,
        },
        { transaction }
      );
    }

    await CreditTransaction.create(
      {
        credit_account_id: acc.id,
        type: "LIMIT_ADJUST",
        amount: acc.credit_limit,
        balance_after: acc.used_balance,
        performed_by_id: req.user.id,
        notes: `Credit limit set to ₹${acc.credit_limit} (approved=${acc.is_approved})`,
      },
      { transaction }
    );
    await transaction.commit();
    account = acc;
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  await logAudit({
    actorId: req.user.id,
    role: req.user.role,
    action: "UPSERT_CREDIT_ACCOUNT",
    entityType: "CreditAccount",
    entityId: account.id,
    after: account.toJSON(),
    ip: req.ip,
  });

  res.json({ success: true, data: { creditAccount: account } });
});

/**
 * GET /api/reports/pnl
 */
const getPnlReport = asyncHandler(async (req, res) => {
  const [b2cOrders, b2bOrders, refunds, deliveryEarnings] = await Promise.all([
    Order.findAll({
      where: { order_status: "DELIVERED" },
      include: [
        { model: OrderItem, as: "items" },
        { model: Shop, as: "shop", attributes: ["id", "commission_percentage"] },
      ],
    }),
    PurchaseOrder.findAll({
      where: { status: { [Op.in]: ["DELIVERED", "COLLECTED", "COMPLETED"] } },
    }),
    Refund.findAll({ where: { status: "PROCESSED" } }),
    DeliveryEarning.findAll(),
  ]);

  const pnl = computePnlMetrics({ b2cOrders, b2bOrders, refunds, deliveryEarnings });
  res.json({ success: true, data: { pnl } });
});

/**
 * GET /api/reports/audit-logs
 */
const getAuditLogs = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
  const logs = await AuditLog.findAll({ order: [["created_at", "DESC"]], limit });
  res.json({ success: true, data: { logs } });
});

module.exports = {
  computePnlMetrics,
  getOrGenerateInvoice,
  getSettlements,
  approveSettlement,
  getCreditAccounts,
  upsertCreditAccount,
  getPnlReport,
  getAuditLogs,
};
