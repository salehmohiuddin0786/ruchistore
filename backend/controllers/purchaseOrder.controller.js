const {
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderStatusHistory,
  B2BCart,
  B2BCartItem,
  Product,
  WholesalePrice,
  PriceTier,
  ShopPricingOverride,
  Shop,
  Warehouse,
  InventoryBalance,
} = require("../models");
const { sequelize } = require("../config/db");
const { AppError, asyncHandler } = require("../middleware/error.middleware");
const { calculateWholesaleOrderPricing } = require("../services/wholesalePricingService");
const { B2B_STATUSES, validateB2BTransition } = require("../services/b2bOrderStateMachine");
const { applyBalanceMovement } = require("../services/inventoryService");
const { creditShopInventoryFromWarehouseItems } = require("../services/shopInventorySyncService");
const { notifyUser } = require("../services/notificationService");

const getOwnedShop = async (userId) => {
  const shop = await Shop.findOne({ where: { owner_id: userId } });
  if (!shop) {
    throw new AppError("No shop profile associated with this account", 404, "SHOP_NOT_FOUND");
  }
  return shop;
};

const generatePONumber = () => {
  const d = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const r = Math.floor(1000 + Math.random() * 9000);
  return `PO-${d}-${r}`;
};

/**
 * POST /api/purchase-orders
 */
const createPurchaseOrder = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const {
    items = [],
    deliveryMode = "DELIVERY",
    warehouseId = null,
    orderType = "B2B_WHOLESALE",
    paymentMethod = "COD",
    notes,
  } = req.body;

  const validOrderType = ["B2B_WHOLESALE", "B2C_REPLENISHMENT"].includes(orderType)
    ? orderType
    : "B2B_WHOLESALE";

  if (!["DELIVERY", "WAREHOUSE_PICKUP"].includes(deliveryMode)) {
    throw new AppError("Invalid deliveryMode. Use DELIVERY or WAREHOUSE_PICKUP", 400, "INVALID_DELIVERY_MODE");
  }

  let requestedItems = items;
  let b2bCart = null;

  if (!requestedItems || requestedItems.length === 0) {
    b2bCart = await B2BCart.findOne({
      where: { shop_id: shop.id },
      include: [{ model: B2BCartItem, as: "items" }],
    });
    if (b2bCart?.items?.length > 0) {
      requestedItems = b2bCart.items.map((ci) => ({
        productId: ci.product_id,
        quantity: ci.quantity,
      }));
    }
  }

  if (!requestedItems || requestedItems.length === 0) {
    throw new AppError("Purchase order must contain at least one wholesale item", 400, "EMPTY_PO");
  }

  const productIds = requestedItems.map((i) => Number(i.productId));
  const products = await Product.findAll({
    where: { id: productIds, is_b2b_enabled: true },
    include: [
      {
        model: WholesalePrice,
        as: "wholesalePrice",
        where: { is_active: true },
        include: [{ model: PriceTier, as: "tiers" }],
      },
    ],
  });
  const productMap = new Map(products.map((p) => [p.id, p]));

  const overrides = await ShopPricingOverride.findAll({
    where: { shop_id: shop.id, product_id: productIds, is_active: true },
  });
  const overrideMap = new Map(overrides.map((o) => [o.product_id, o]));

  const pricingLineItems = requestedItems.map((reqItem) => {
    const prod = productMap.get(Number(reqItem.productId));
    if (!prod || !prod.wholesalePrice) {
      throw new AppError(`Wholesale pricing not available for product #${reqItem.productId}`, 400, "NO_WHOLESALE_PRICE");
    }
    return {
      productId: prod.id,
      name: prod.name,
      sku: prod.sku,
      quantity: reqItem.quantity,
      wholesalePrice: prod.wholesalePrice,
      tiers: prod.wholesalePrice.tiers || [],
      override: overrideMap.get(prod.id) || null,
      gstRate: Number(prod.gst_rate || 5),
    };
  });

  const shippingCharge = deliveryMode === "WAREHOUSE_PICKUP" ? 0 : 150;
  const pricing = calculateWholesaleOrderPricing(pricingLineItems, { shippingCharge });

  const transaction = await sequelize.transaction();
  let po;
  try {
    const pickupCode = deliveryMode === "WAREHOUSE_PICKUP" ? String(Math.floor(100000 + Math.random() * 900000)) : null;

    const centralWh = warehouseId ? null : await Warehouse.findOne({ where: { is_active: true }, transaction });
    po = await PurchaseOrder.create(
      {
        po_number: generatePONumber(),
        order_type: validOrderType,
        shop_id: shop.id,
        created_by_user_id: req.user.id,
        warehouse_id: warehouseId || centralWh?.id || null,
        delivery_mode: deliveryMode,
        status: B2B_STATUSES.SUBMITTED,
        subtotal: pricing.subtotal,
        bulk_discount: pricing.bulkDiscount,
        tax_amount: pricing.taxAmount,
        shipping_charge: pricing.shippingCharge,
        total_amount: pricing.totalAmount,
        payment_method: paymentMethod === "CREDIT" ? "CREDIT" : "COD",
        payment_status: "PENDING",
        pickup_code: pickupCode,
        notes: notes || null,
      },
      { transaction }
    );

    for (const item of pricing.items) {
      const prod = productMap.get(item.productId);
      await PurchaseOrderItem.create(
        {
          purchase_order_id: po.id,
          product_id: item.productId,
          name: item.name,
          sku: prod?.sku || null,
          ordered_qty: item.quantity,
          fulfilled_qty: 0,
          unit_price: item.unitPrice,
          gst_rate: item.gstRate,
          tax_amount: item.lineTax,
          total_price: item.lineTotal,
          applied_rule: item.appliedRule,
        },
        { transaction }
      );
    }

    await PurchaseOrderStatusHistory.create(
      {
        purchase_order_id: po.id,
        status: B2B_STATUSES.SUBMITTED,
        changed_by_id: req.user.id,
        role: req.user.role,
        note: `B2B Purchase Order submitted (${deliveryMode})`,
      },
      { transaction }
    );

    if (b2bCart) {
      await B2BCartItem.destroy({ where: { cart_id: b2bCart.id }, transaction });
    }

    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  await notifyUser({
    userId: req.user.id,
    title: `B2B PO ${po.po_number} Submitted`,
    message: `Your wholesale purchase order (${deliveryMode}) for ₹${Number(po.total_amount).toFixed(2)} has been submitted.`,
    type: "B2B_PO",
    referenceId: po.id,
  });

  res.status(201).json({
    success: true,
    message: `Purchase Order ${po.po_number} submitted successfully`,
    data: { purchaseOrder: po },
  });
});

/**
 * GET /api/purchase-orders
 */
const getPurchaseOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const offset = (page - 1) * limit;

  const where = {};
  if (req.user.role === "SHOP_OWNER") {
    const shop = await getOwnedShop(req.user.id);
    where.shop_id = shop.id;
  } else if (req.query.shopId) {
    where.shop_id = req.query.shopId;
  }
  if (req.query.status) {
    where.status = req.query.status;
  }

  const { count, rows } = await PurchaseOrder.findAndCountAll({
    where,
    include: [
      { model: Shop, as: "shop", attributes: ["id", "name", "phone"] },
      { model: Warehouse, as: "warehouse", attributes: ["id", "name", "code"] },
      { model: PurchaseOrderItem, as: "items" },
    ],
    order: [["created_at", "DESC"]],
    limit,
    offset,
  });

  res.json({
    success: true,
    data: {
      purchaseOrders: rows,
      pagination: { total: count, page, limit, pages: Math.ceil(count / limit) },
    },
  });
});

/**
 * GET /api/purchase-orders/:id
 */
const getPurchaseOrderById = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findByPk(req.params.id, {
    include: [
      { model: Shop, as: "shop", attributes: ["id", "name", "address", "phone"] },
      { model: Warehouse, as: "warehouse", attributes: ["id", "name", "code", "address"] },
      { model: PurchaseOrderItem, as: "items" },
      { model: PurchaseOrderStatusHistory, as: "statusHistory" },
    ],
  });
  if (!po) throw new AppError("Purchase order not found", 404, "PO_NOT_FOUND");

  if (req.user.role === "SHOP_OWNER") {
    const shop = await getOwnedShop(req.user.id);
    if (po.shop_id !== shop.id) {
      throw new AppError("Access denied to another shop's purchase order", 403, "FORBIDDEN");
    }
  }

  res.json({ success: true, data: { purchaseOrder: po } });
});

/**
 * POST /api/purchase-orders/:id/reorder
 */
const reorderPurchaseOrder = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const po = await PurchaseOrder.findByPk(req.params.id, {
    include: [{ model: PurchaseOrderItem, as: "items" }],
  });
  if (!po || po.shop_id !== shop.id) {
    throw new AppError("Purchase order not found", 404, "PO_NOT_FOUND");
  }

  const [cart] = await B2BCart.findOrCreate({ where: { shop_id: shop.id } });
  for (const item of po.items || []) {
    const [cartItem, created] = await B2BCartItem.findOrCreate({
      where: { cart_id: cart.id, product_id: item.product_id },
      defaults: { quantity: item.ordered_qty },
    });
    if (!created) {
      await cartItem.update({ quantity: item.ordered_qty });
    }
  }

  res.json({ success: true, message: "Previous order items added to wholesale cart" });
});

/**
 * PATCH /api/purchase-orders/:id/status
 */
const updatePurchaseOrderStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  const po = await PurchaseOrder.findByPk(req.params.id);
  if (!po) throw new AppError("Purchase order not found", 404, "PO_NOT_FOUND");

  if (req.user.role === "SHOP_OWNER") {
    const shop = await getOwnedShop(req.user.id);
    if (po.shop_id !== shop.id) {
      throw new AppError("Access denied", 403, "FORBIDDEN");
    }
  }

  const check = validateB2BTransition(po.status, status, req.user.role);
  if (!check.valid) {
    throw new AppError(check.reason, 400, "INVALID_B2B_TRANSITION");
  }

  const transaction = await sequelize.transaction();
  try {
    await po.update({ status }, { transaction });
    await PurchaseOrderStatusHistory.create(
      {
        purchase_order_id: po.id,
        status,
        changed_by_id: req.user.id,
        role: req.user.role,
        note: note || `Status updated to ${status}`,
      },
      { transaction }
    );
    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  await notifyUser({
    userId: po.created_by_user_id,
    title: `Wholesale Order ${po.po_number} Update`,
    message: `Your wholesale order status is now ${status}.`,
    type: "B2B_PO",
    referenceId: po.id,
  });

  res.json({ success: true, message: `Purchase order status updated to ${status}`, data: { purchaseOrder: po } });
});

/**
 * POST /api/purchase-orders/:id/confirm-receipt
 * Credits receiving shop's RUCHI_SUPPLIED InventoryBalance only after explicit receipt confirmation.
 */
const confirmPurchaseOrderReceipt = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const transaction = await sequelize.transaction();

  let po;
  try {
    po = await PurchaseOrder.findByPk(req.params.id, {
      include: [{ model: PurchaseOrderItem, as: "items" }],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!po || po.shop_id !== shop.id) {
      throw new AppError("Purchase order not found", 404, "PO_NOT_FOUND");
    }
    if (!["DELIVERED", "COLLECTED"].includes(po.status)) {
      throw new AppError("Receipt can only be confirmed after delivery or warehouse pickup", 400, "INVALID_STATE");
    }
    if (po.receipt_confirmed_at) {
      throw new AppError("Receipt has already been confirmed for this purchase order", 400, "ALREADY_CONFIRMED");
    }

    await creditShopInventoryFromWarehouseItems({
      shopId: shop.id,
      items: (po.items || []).map((item) => ({
        productId: item.product_id,
        qty: item.fulfilled_qty > 0 ? item.fulfilled_qty : item.ordered_qty,
        unitCost: item.unit_price,
      })),
      referenceType: "B2B_PO_RECEIPT",
      referenceId: po.id,
      referenceNumber: po.po_number,
      userId: req.user.id,
      transaction,
    });

    await po.update(
      {
        status: B2B_STATUSES.COMPLETED,
        receipt_confirmed_at: new Date(),
      },
      { transaction }
    );

    await PurchaseOrderStatusHistory.create(
      {
        purchase_order_id: po.id,
        status: B2B_STATUSES.COMPLETED,
        changed_by_id: req.user.id,
        role: req.user.role,
        note: "Shop owner confirmed goods receipt; RUCHI_SUPPLIED stock credited",
      },
      { transaction }
    );

    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  res.json({
    success: true,
    message: `Receipt confirmed for ${po.po_number}. Ruchi-supplied inventory updated.`,
    data: { purchaseOrder: po },
  });
});

module.exports = {
  createPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrderById,
  reorderPurchaseOrder,
  updatePurchaseOrderStatus,
  confirmPurchaseOrderReceipt,
};
