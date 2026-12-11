const { Op } = require("sequelize");
const {
  Warehouse,
  WarehouseLocation,
  InventoryBalance,
  StockMovement,
  StockAdjustmentRequest,
  WarehousePackage,
  WarehouseTask,
  ReturnInspection,
  Product,
  Category,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderStatusHistory,
  Supplier,
  SupplierPurchaseOrder,
  GoodsReceipt,
  GoodsReceiptItem,
  B2BDelivery,
  Shop,
  User,
} = require("../models");
const { sequelize } = require("../config/db");
const { AppError, asyncHandler } = require("../middleware/error.middleware");
const { getAvailableQty, applyBalanceMovement } = require("../services/inventoryService");
const { creditShopInventoryFromWarehouseItems } = require("../services/shopInventorySyncService");
const { B2B_STATUSES } = require("../services/b2bOrderStateMachine");
const { logAudit } = require("../services/auditService");

/**
 * Resolves the ONE central warehouse (enforcing single-central-warehouse policy)
 */
const getCentralWarehouse = async (transaction = null) => {
  const [wh] = await Warehouse.findOrCreate({
    where: { code: "RUCHI-CENTRAL-WH-01" },
    defaults: {
      name: "Ruchi Store Central Warehouse",
      code: "RUCHI-CENTRAL-WH-01",
      address: "Plot 10, IDA Uppal Logistics Hub",
      city: "Hyderabad",
      state: "Telangana",
      pincode: "500039",
      is_active: true,
    },
    ...(transaction ? { transaction } : {}),
  });
  return wh;
};

/**
 * GET /api/warehouse/dashboard
 * Live database-backed statistics for the single central warehouse
 */
const getDashboard = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const todayStr = new Date().toISOString().slice(0, 10);
  const thirtyDaysLater = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [
    warehouseBalances,
    pendingPOs,
    pendingSpoCount,
    pendingApprovalsCount,
    recentMovements,
    pendingTasksCount,
  ] = await Promise.all([
    InventoryBalance.findAll({
      where: { owner_type: "WAREHOUSE", warehouse_id: centralWh.id },
      include: [
        {
          model: Product,
          as: "product",
          attributes: ["id", "name", "sku", "image", "unit", "unit_value", "category_id"],
          include: [{ model: Category, as: "category", attributes: ["id", "name", "image"] }],
        },
        { model: WarehouseLocation, as: "location", attributes: ["id", "location_code", "zone", "rack", "shelf", "bin"] },
      ],
    }),
    PurchaseOrder.findAll({
      where: {
        status: {
          [Op.in]: [
            "SUBMITTED",
            "UNDER_REVIEW",
            "PAYMENT_PENDING",
            "CONFIRMED",
            "PAID",
            "PICKING",
            "PACKED",
            "PARTIALLY_FULFILLED",
            "READY_FOR_DISPATCH",
            "READY_FOR_PICKUP",
            "IN_TRANSIT",
          ],
        },
      },
      include: [
        { model: Shop, as: "shop", attributes: ["id", "name", "phone"] },
        { model: PurchaseOrderItem, as: "items" },
        { model: WarehousePackage, as: "packages" },
      ],
      order: [["created_at", "ASC"]],
    }),
    SupplierPurchaseOrder.count({
      where: { status: { [Op.in]: ["ORDERED", "PARTIALLY_RECEIVED"] } },
    }),
    StockAdjustmentRequest.count({ where: { status: "PENDING" } }),
    StockMovement.findAll({
      include: [
        { model: InventoryBalance, as: "balance", where: { owner_type: "WAREHOUSE" }, attributes: ["id", "stock_source"] },
        { model: Product, as: "product", attributes: ["id", "name", "sku"] },
      ],
      order: [["created_at", "DESC"]],
      limit: 12,
    }),
    WarehouseTask.count({ where: { warehouse_id: centralWh.id, status: { [Op.in]: ["PENDING", "ASSIGNED", "IN_PROGRESS"] } } }),
  ]);

  const formattedBalances = warehouseBalances.map((b) => {
    const plain = b.toJSON();
    return { ...plain, available_qty: getAvailableQty(plain) };
  });

  const totalPhysicalStock = formattedBalances.reduce((s, b) => s + (b.physical_qty || 0), 0);
  const availableStock = formattedBalances.reduce((s, b) => s + b.available_qty, 0);
  const reservedStock = formattedBalances.reduce((s, b) => s + (b.reserved_qty || 0), 0);
  const damagedInventory = formattedBalances.reduce((s, b) => s + (b.damaged_qty || 0) + (b.quarantined_qty || 0), 0);

  const lowStockAlerts = formattedBalances.filter((b) => b.available_qty <= (b.low_stock_threshold || 5));
  const expiryAlerts = formattedBalances.filter(
    (b) => b.expiry_date && String(b.expiry_date).slice(0, 10) <= thirtyDaysLater
  );
  const expiredCount = formattedBalances.filter(
    (b) => b.expiry_date && String(b.expiry_date).slice(0, 10) < todayStr
  ).length;

  const pendingB2BOrders = pendingPOs.filter((p) => p.order_type !== "B2C_REPLENISHMENT").length;
  const pendingB2CRepRequests = pendingPOs.filter((p) => p.order_type === "B2C_REPLENISHMENT").length;
  const pendingPicking = pendingPOs.filter((p) => ["CONFIRMED", "PAID", "PICKING"].includes(p.status)).length;
  const pendingPacking = pendingPOs.filter((p) => ["PICKING", "PARTIALLY_FULFILLED"].includes(p.status)).length;
  const readyForDispatch = pendingPOs.filter((p) => ["READY_FOR_DISPATCH", "READY_FOR_PICKUP"].includes(p.status)).length;

  res.json({
    success: true,
    data: {
      warehouse: centralWh,
      warehouses: [centralWh],
      stats: {
        totalProducts: formattedBalances.length,
        totalPhysicalStock,
        availableStock,
        reservedStock,
        lowStockCount: lowStockAlerts.length,
        pendingReceivingCount: pendingSpoCount,
        pendingB2BOrders,
        pendingB2CRepRequests,
        pendingPicking,
        pendingPacking,
        readyForDispatch,
        pendingManagerApprovals: pendingApprovalsCount,
        damagedInventory,
        expiringInventory: expiryAlerts.length,
        expiredCount,
        pendingTasksCount,
      },
      // Legacy top-level compatibility fields
      totalWarehouseSkus: formattedBalances.length,
      lowStockCount: lowStockAlerts.length,
      pendingFulfilmentCount: pendingPOs.length,
      balances: formattedBalances,
      queue: pendingPOs,
      recentMovements,
      lowStockAlerts: lowStockAlerts.slice(0, 10),
      expiryAlerts: expiryAlerts.slice(0, 10),
    },
  });
});

/**
 * Warehouse Locations (Single Central Warehouse)
 */
const getLocations = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const locations = await WarehouseLocation.findAll({
    where: { warehouse_id: centralWh.id },
    order: [["location_code", "ASC"]],
  });
  res.json({ success: true, data: { warehouse: centralWh, locations } });
});

const createLocation = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const { zone, rack, shelf, bin, locationCode, capacity = null } = req.body;
  if (!zone || !rack || !shelf || !bin) {
    throw new AppError("zone, rack, shelf, and bin are required", 400, "MISSING_FIELDS");
  }
  const code = (locationCode || `${zone}-${rack}-${shelf}-${bin}`).toUpperCase();
  const loc = await WarehouseLocation.create({
    warehouse_id: centralWh.id,
    zone,
    rack,
    shelf,
    bin,
    location_code: code,
    capacity,
  });
  res.status(201).json({ success: true, data: { location: loc } });
});

/**
 * Goods Receiving (GRN) — Prevents duplicate receiving on same SPO if already RECEIVED
 */
const getGoodsReceipts = asyncHandler(async (req, res) => {
  const receipts = await GoodsReceipt.findAll({
    include: [
      { model: Supplier, as: "supplier", attributes: ["id", "name", "code"] },
      { model: GoodsReceiptItem, as: "items", include: [{ model: Product, as: "product", attributes: ["id", "name", "sku"] }] },
    ],
    order: [["created_at", "DESC"]],
    limit: 50,
  });
  res.json({ success: true, data: { receipts } });
});

const createGoodsReceipt = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const { warehouseId, supplierId = null, supplierPoId = null, items = [], notes, documentUrl = null } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError("At least one received item is required", 400, "MISSING_FIELDS");
  }

  const effectiveWhId = warehouseId || centralWh.id;
  const transaction = await sequelize.transaction();
  let grn;

  try {
    if (supplierPoId) {
      const spo = await SupplierPurchaseOrder.findByPk(supplierPoId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!spo) throw new AppError("Supplier purchase order not found", 404, "SPO_NOT_FOUND");
      if (spo.status === "RECEIVED") {
        throw new AppError("Duplicate receiving blocked: Supplier PO is already fully received", 400, "DUPLICATE_RECEIPT");
      }
      await spo.update({ status: "RECEIVED" }, { transaction });
    }

    const grnNumber = `GRN-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
    grn = await GoodsReceipt.create(
      {
        grn_number: grnNumber,
        warehouse_id: effectiveWhId,
        supplier_id: supplierId,
        supplier_po_id: supplierPoId,
        received_by_id: req.user.id,
        status: "POSTED",
        notes: notes || null,
        document_url: documentUrl || null,
      },
      { transaction }
    );

    for (const item of items) {
      const acceptedQty = Math.max(0, parseInt(item.receivedQty || 0, 10));
      const damagedQty = Math.max(0, parseInt(item.damagedQty || 0, 10));
      if (!item.productId || acceptedQty + damagedQty <= 0) {
        throw new AppError("Each GRN item must have productId and positive accepted or damaged quantity", 400, "INVALID_ITEM");
      }

      await GoodsReceiptItem.create(
        {
          goods_receipt_id: grn.id,
          product_id: item.productId,
          received_qty: acceptedQty,
          damaged_qty: damagedQty,
          unit_cost: item.unitCost || null,
          batch_number: item.batchNumber || null,
          expiry_date: item.expiryDate || null,
        },
        { transaction }
      );

      const [balance] = await InventoryBalance.findOrCreate({
        where: {
          product_id: item.productId,
          owner_type: "WAREHOUSE",
          owner_id: effectiveWhId,
          warehouse_id: effectiveWhId,
          stock_source: "WAREHOUSE",
        },
        defaults: {
          physical_qty: 0,
          reserved_qty: 0,
          damaged_qty: 0,
          quarantined_qty: 0,
          location_id: item.locationId || null,
          purchase_cost: item.unitCost || null,
          batch_number: item.batchNumber || null,
          expiry_date: item.expiryDate || null,
        },
        transaction,
      });

      if (item.batchNumber || item.expiryDate || item.locationId) {
        await balance.update(
          {
            ...(item.batchNumber ? { batch_number: item.batchNumber } : {}),
            ...(item.expiryDate ? { expiry_date: item.expiryDate } : {}),
            ...(item.locationId ? { location_id: item.locationId } : {}),
            ...(item.unitCost ? { purchase_cost: item.unitCost } : {}),
          },
          { transaction }
        );
      }

      if (acceptedQty > 0) {
        await applyBalanceMovement({
          balanceId: balance.id,
          movementType: "STOCK_IN",
          quantity: acceptedQty,
          referenceType: "GOODS_RECEIPT",
          referenceId: grn.id,
          performedById: req.user.id,
          notes: `GRN ${grnNumber} accepted stock-in`,
          transaction,
        });
      }
      if (damagedQty > 0) {
        await applyBalanceMovement({
          balanceId: balance.id,
          movementType: "STOCK_IN",
          quantity: damagedQty,
          referenceType: "GOODS_RECEIPT",
          referenceId: grn.id,
          performedById: req.user.id,
          notes: `GRN ${grnNumber} damaged receipt`,
          transaction,
        });
        await applyBalanceMovement({
          balanceId: balance.id,
          movementType: "DAMAGED",
          quantity: damagedQty,
          referenceType: "GOODS_RECEIPT",
          referenceId: grn.id,
          performedById: req.user.id,
          notes: `GRN ${grnNumber} isolated as damaged`,
          transaction,
        });
      }
    }

    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  res.status(201).json({ success: true, message: `Goods Receipt ${grn.grn_number} posted`, data: { goodsReceipt: grn } });
});

/**
 * Picking & Packing Station
 */
const pickPurchaseOrder = asyncHandler(async (req, res) => {
  const { itemQuantities = {}, notes } = req.body;
  const transaction = await sequelize.transaction();
  let po;

  try {
    po = await PurchaseOrder.findByPk(req.params.poId, {
      include: [{ model: PurchaseOrderItem, as: "items" }],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!po) throw new AppError("Purchase order not found", 404, "PO_NOT_FOUND");
    if (!["CONFIRMED", "PAID", "PICKING"].includes(po.status)) {
      throw new AppError(`Cannot pick PO in status ${po.status}`, 400, "INVALID_STATE");
    }

    let isPartial = false;
    for (const item of po.items || []) {
      const pickedQty = itemQuantities[item.id] !== undefined ? parseInt(itemQuantities[item.id], 10) : item.ordered_qty;
      if (pickedQty < 0 || pickedQty > item.ordered_qty) {
        throw new AppError(`Invalid picked quantity for ${item.name}`, 400, "INVALID_QTY");
      }
      if (pickedQty < item.ordered_qty) isPartial = true;
      await item.update({ fulfilled_qty: pickedQty }, { transaction });
    }

    const nextStatus = isPartial ? B2B_STATUSES.PARTIALLY_FULFILLED : B2B_STATUSES.PICKING;
    await po.update({ status: nextStatus }, { transaction });
    await PurchaseOrderStatusHistory.create(
      {
        purchase_order_id: po.id,
        status: nextStatus,
        changed_by_id: req.user.id,
        role: req.user.role,
        note: notes || `Picked quantities recorded (${nextStatus})`,
      },
      { transaction }
    );
    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  res.json({ success: true, message: `Picking recorded for ${po.po_number}`, data: { purchaseOrder: po } });
});

const packPurchaseOrder = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const { warehouseId, itemQuantities = {}, weightKg = null, notes } = req.body;
  const transaction = await sequelize.transaction();
  let po;
  let pkg;

  try {
    po = await PurchaseOrder.findByPk(req.params.poId, {
      include: [{ model: PurchaseOrderItem, as: "items" }],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!po) throw new AppError("Purchase order not found", 404, "PO_NOT_FOUND");
    if (!["CONFIRMED", "PAID", "PICKING", "PARTIALLY_FULFILLED"].includes(po.status)) {
      throw new AppError(`Cannot pack PO in status ${po.status}`, 400, "INVALID_STATE");
    }

    const effectiveWarehouseId = warehouseId || po.warehouse_id || centralWh.id;
    let totalUnitsPacked = 0;

    for (const item of po.items || []) {
      const packQty =
        itemQuantities[item.id] !== undefined
          ? parseInt(itemQuantities[item.id], 10)
          : item.fulfilled_qty > 0
            ? item.fulfilled_qty
            : item.ordered_qty;

      if (packQty > 0) {
        const balance = await InventoryBalance.findOne({
          where: {
            product_id: item.product_id,
            owner_type: "WAREHOUSE",
            warehouse_id: effectiveWarehouseId,
            stock_source: "WAREHOUSE",
          },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (!balance || getAvailableQty(balance) < packQty) {
          throw new AppError(`Insufficient sellable warehouse stock for ${item.name}`, 400, "OUT_OF_STOCK");
        }

        await applyBalanceMovement({
          balanceId: balance.id,
          movementType: "STOCK_OUT",
          quantity: packQty,
          referenceType: po.order_type === "B2C_REPLENISHMENT" ? "B2C_REPLENISHMENT_PACK" : "B2B_PO_PACK",
          referenceId: po.id,
          performedById: req.user.id,
          notes: `Packed for ${po.po_number}`,
          transaction,
        });
        totalUnitsPacked += packQty;
      }

      await item.update({ fulfilled_qty: packQty }, { transaction });
    }

    const pkgCode = `PKG-${po.po_number}-${Math.floor(100 + Math.random() * 900)}`;
    pkg = await WarehousePackage.create(
      {
        purchase_order_id: po.id,
        package_code: pkgCode,
        packed_by_id: req.user.id,
        weight_kg: weightKg,
        item_count: totalUnitsPacked,
        status: "PACKED",
        notes: notes || null,
      },
      { transaction }
    );

    const nextStatus =
      po.delivery_mode === "WAREHOUSE_PICKUP"
        ? B2B_STATUSES.READY_FOR_PICKUP
        : B2B_STATUSES.READY_FOR_DISPATCH;

    await po.update({ warehouse_id: effectiveWarehouseId, status: nextStatus }, { transaction });
    await PurchaseOrderStatusHistory.create(
      {
        purchase_order_id: po.id,
        status: nextStatus,
        changed_by_id: req.user.id,
        role: req.user.role,
        note: `Packed (${pkgCode}) -> ${nextStatus}`,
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
    message: `PO ${po.po_number} packed (${pkg.package_code}) -> ${po.status}`,
    data: { purchaseOrder: po, package: pkg },
  });
});

/**
 * Dispatch & Pickup
 */
const dispatchPurchaseOrder = asyncHandler(async (req, res) => {
  const { driverName, driverPhone, vehicleNumber, markDelivered = false, notes } = req.body;
  const transaction = await sequelize.transaction();
  let po;

  try {
    po = await PurchaseOrder.findByPk(req.params.poId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!po) throw new AppError("Purchase order not found", 404, "PO_NOT_FOUND");
    if (po.delivery_mode !== "DELIVERY") {
      throw new AppError("This PO is configured for WAREHOUSE_PICKUP", 400, "INVALID_MODE");
    }
    if (!["READY_FOR_DISPATCH", "IN_TRANSIT"].includes(po.status)) {
      throw new AppError(`Cannot dispatch PO in status ${po.status}`, 400, "INVALID_STATE");
    }

    const nextStatus = markDelivered ? B2B_STATUSES.DELIVERED : B2B_STATUSES.IN_TRANSIT;
    const [delivery, created] = await B2BDelivery.findOrCreate({
      where: { purchase_order_id: po.id },
      defaults: {
        warehouse_id: po.warehouse_id,
        driver_name: driverName || null,
        driver_phone: driverPhone || null,
        vehicle_number: vehicleNumber || null,
        status: markDelivered ? "DELIVERED" : "IN_TRANSIT",
        dispatched_at: new Date(),
        delivered_at: markDelivered ? new Date() : null,
        notes: notes || null,
      },
      transaction,
    });
    if (!created) {
      await delivery.update(
        {
          driver_name: driverName || delivery.driver_name,
          driver_phone: driverPhone || delivery.driver_phone,
          vehicle_number: vehicleNumber || delivery.vehicle_number,
          status: markDelivered ? "DELIVERED" : "IN_TRANSIT",
          delivered_at: markDelivered ? new Date() : delivery.delivered_at,
          notes: notes || delivery.notes,
        },
        { transaction }
      );
    }

    await WarehousePackage.update(
      { status: "DISPATCHED" },
      { where: { purchase_order_id: po.id }, transaction }
    );

    const shouldAutoCredit = Boolean(markDelivered) && !po.receipt_confirmed_at;
    await po.update(
      {
        status: nextStatus,
        ...(shouldAutoCredit ? { receipt_confirmed_at: new Date() } : {}),
      },
      { transaction }
    );

    if (shouldAutoCredit) {
      const poItems = await PurchaseOrderItem.findAll({ where: { purchase_order_id: po.id }, transaction });
      await creditShopInventoryFromWarehouseItems({
        shopId: po.shop_id,
        items: poItems.map((it) => ({
          productId: it.product_id,
          qty: it.fulfilled_qty > 0 ? it.fulfilled_qty : it.ordered_qty,
          unitCost: it.unit_price,
        })),
        referenceType: "B2B_PO_DELIVERY",
        referenceId: po.id,
        referenceNumber: po.po_number,
        userId: req.user.id,
        transaction,
      });
    }

    await PurchaseOrderStatusHistory.create(
      {
        purchase_order_id: po.id,
        status: nextStatus,
        changed_by_id: req.user.id,
        role: req.user.role,
        note: `Warehouse dispatch -> ${nextStatus}`,
      },
      { transaction }
    );

    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  res.json({ success: true, message: `PO ${po.po_number} is now ${po.status}`, data: { purchaseOrder: po } });
});

const verifyWarehousePickup = asyncHandler(async (req, res) => {
  const { pickupCode } = req.body;
  const transaction = await sequelize.transaction();
  let po;

  try {
    po = await PurchaseOrder.findByPk(req.params.poId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!po) throw new AppError("Purchase order not found", 404, "PO_NOT_FOUND");
    if (po.delivery_mode !== "WAREHOUSE_PICKUP" || po.status !== B2B_STATUSES.READY_FOR_PICKUP) {
      throw new AppError("PO is not ready for warehouse pickup", 400, "INVALID_STATE");
    }
    if (!pickupCode || String(pickupCode).trim() !== String(po.pickup_code)) {
      throw new AppError("Invalid warehouse pickup code", 400, "INVALID_PICKUP_CODE");
    }

    await WarehousePackage.update(
      { status: "COLLECTED" },
      { where: { purchase_order_id: po.id }, transaction }
    );
    const shouldAutoCredit = !po.receipt_confirmed_at;
    await po.update(
      {
        status: B2B_STATUSES.COLLECTED,
        ...(shouldAutoCredit ? { receipt_confirmed_at: new Date() } : {}),
      },
      { transaction }
    );
    if (shouldAutoCredit) {
      const poItems = await PurchaseOrderItem.findAll({ where: { purchase_order_id: po.id }, transaction });
      await creditShopInventoryFromWarehouseItems({
        shopId: po.shop_id,
        items: poItems.map((it) => ({
          productId: it.product_id,
          qty: it.fulfilled_qty > 0 ? it.fulfilled_qty : it.ordered_qty,
          unitCost: it.unit_price,
        })),
        referenceType: "B2B_PO_PICKUP",
        referenceId: po.id,
        referenceNumber: po.po_number,
        userId: req.user.id,
        transaction,
      });
    }
    await PurchaseOrderStatusHistory.create(
      {
        purchase_order_id: po.id,
        status: B2B_STATUSES.COLLECTED,
        changed_by_id: req.user.id,
        role: req.user.role,
        note: "Shop representative verified pickup code and collected goods",
      },
      { transaction }
    );
    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  res.json({ success: true, message: `Pickup verified for ${po.po_number}`, data: { purchaseOrder: po } });
});

/**
 * Stock Adjustment Requests — Staff submits; ONLY WAREHOUSE_MANAGER / ADMIN can approve (never self-approve!)
 */
const getAdjustments = asyncHandler(async (req, res) => {
  const where = {};
  if (req.query.status) where.status = req.query.status;
  const requests = await StockAdjustmentRequest.findAll({
    where,
    include: [
      { model: Product, as: "product", attributes: ["id", "name", "sku"] },
      { model: User, as: "requestedBy", attributes: ["id", "name", "role"] },
      { model: User, as: "reviewedBy", attributes: ["id", "name", "role"] },
    ],
    order: [["created_at", "DESC"]],
    limit: 50,
  });
  res.json({ success: true, data: { requests } });
});

const submitAdjustmentRequest = asyncHandler(async (req, res) => {
  const { balanceId, countedQty, reason, notes } = req.body;
  if (!balanceId || countedQty === undefined || !reason) {
    throw new AppError("balanceId, countedQty, and reason are required", 400, "MISSING_FIELDS");
  }

  const balance = await InventoryBalance.findByPk(balanceId, {
    include: [{ model: Product, as: "product", attributes: ["id", "sku"] }],
  });
  if (!balance || balance.owner_type !== "WAREHOUSE") {
    throw new AppError("Warehouse inventory balance not found", 404, "BALANCE_NOT_FOUND");
  }

  const counted = parseInt(countedQty, 10);
  if (isNaN(counted) || counted < 0) {
    throw new AppError("countedQty must be a non-negative integer", 400, "INVALID_QTY");
  }

  const recorded = balance.physical_qty;
  const diff = counted - recorded;

  const requestRow = await StockAdjustmentRequest.create({
    balance_id: balance.id,
    product_id: balance.product_id,
    sku: balance.product?.sku || null,
    recorded_qty: recorded,
    counted_qty: counted,
    difference_qty: diff,
    reason,
    notes: notes || null,
    requested_by_id: req.user.id,
    status: "PENDING",
  });

  res.status(201).json({
    success: true,
    message: "Stock adjustment request submitted for Warehouse Manager approval",
    data: { request: requestRow },
  });
});

const reviewAdjustmentRequest = asyncHandler(async (req, res) => {
  const { decision, decisionNotes } = req.body;
  if (!["APPROVED", "REJECTED"].includes(decision)) {
    throw new AppError("decision must be APPROVED or REJECTED", 400, "INVALID_DECISION");
  }

  const transaction = await sequelize.transaction();
  let reqRow;

  try {
    reqRow = await StockAdjustmentRequest.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!reqRow) throw new AppError("Adjustment request not found", 404, "REQUEST_NOT_FOUND");
    if (reqRow.status !== "PENDING") {
      throw new AppError(`Request is already ${reqRow.status}`, 400, "ALREADY_REVIEWED");
    }
    if (reqRow.requested_by_id === req.user.id) {
      throw new AppError("Self-approval is strictly prohibited. Another Warehouse Manager must review.", 403, "SELF_APPROVAL_FORBIDDEN");
    }

    if (decision === "APPROVED") {
      const balance = await InventoryBalance.findByPk(reqRow.balance_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!balance) throw new AppError("Target inventory balance not found", 404, "BALANCE_NOT_FOUND");

      const physicalBefore = balance.physical_qty;
      const physicalAfter = Math.max(0, reqRow.counted_qty);

      await balance.update({ physical_qty: physicalAfter }, { transaction });
      await StockMovement.create(
        {
          balance_id: balance.id,
          product_id: balance.product_id,
          movement_type: "ADJUSTMENT",
          quantity: Math.abs(physicalAfter - physicalBefore),
          physical_before: physicalBefore,
          physical_after: physicalAfter,
          reserved_before: balance.reserved_qty,
          reserved_after: balance.reserved_qty,
          reference_type: "ADJUSTMENT_REQUEST",
          reference_id: reqRow.id,
          performed_by_id: req.user.id,
          notes: `Manager approved (${reqRow.reason}): ${decisionNotes || ""}`,
        },
        { transaction }
      );
    }

    await reqRow.update(
      {
        status: decision,
        reviewed_by_id: req.user.id,
        decision_notes: decisionNotes || null,
        reviewed_at: new Date(),
      },
      { transaction }
    );

    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  await logAudit({
    actorId: req.user.id,
    role: req.user.role,
    action: `STOCK_ADJUSTMENT_${decision}`,
    entityType: "StockAdjustmentRequest",
    entityId: reqRow.id,
    after: reqRow.toJSON(),
    ip: req.ip,
  });

  res.json({
    success: true,
    message: `Stock adjustment request ${decision.toLowerCase()}`,
    data: { request: reqRow },
  });
});

/**
 * Returns Inspection (Never auto-adds to sellable stock)
 */
const getReturnInspections = asyncHandler(async (req, res) => {
  const inspections = await ReturnInspection.findAll({
    include: [
      { model: PurchaseOrder, as: "purchaseOrder", attributes: ["id", "po_number", "status"] },
      { model: Product, as: "product", attributes: ["id", "name", "sku"] },
      { model: User, as: "inspector", attributes: ["id", "name"] },
    ],
    order: [["created_at", "DESC"]],
    limit: 50,
  });
  res.json({ success: true, data: { inspections } });
});

const inspectReturn = asyncHandler(async (req, res) => {
  const { purchaseOrderId, productId, returnedQty, reason, condition, outcome, inspectionNotes } = req.body;
  const validOutcomes = ["RESELLABLE", "DAMAGED", "EXPIRED", "QUARANTINED", "INSPECTION_REQUIRED"];
  if (!purchaseOrderId || !productId || !returnedQty || !validOutcomes.includes(outcome)) {
    throw new AppError("purchaseOrderId, productId, returnedQty, and valid outcome are required", 400, "MISSING_FIELDS");
  }

  const centralWh = await getCentralWarehouse();
  const transaction = await sequelize.transaction();
  let inspection;

  try {
    const balance = await InventoryBalance.findOne({
      where: { product_id: productId, owner_type: "WAREHOUSE", warehouse_id: centralWh.id },
      transaction,
    });

    inspection = await ReturnInspection.create(
      {
        purchase_order_id: purchaseOrderId,
        product_id: productId,
        balance_id: balance?.id || null,
        returned_qty: parseInt(returnedQty, 10),
        reason: reason || null,
        condition: condition || null,
        outcome,
        inspector_id: req.user.id,
        inspection_notes: inspectionNotes || null,
      },
      { transaction }
    );

    // Note: Returned goods are NOT automatically added to sellable stock.
    await PurchaseOrder.update({ status: B2B_STATUSES.RETURNED }, { where: { id: purchaseOrderId }, transaction });
    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  res.status(201).json({
    success: true,
    message: `Return inspection recorded (${outcome}). Sellable stock untouched pending manager disposition.`,
    data: { inspection },
  });
});

/**
 * Staff Tasks & Central Warehouse Settings
 */
const getTasks = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const where = { warehouse_id: centralWh.id };
  if (req.user.role === "WAREHOUSE_STAFF") {
    where[Op.or] = [{ assigned_to_id: req.user.id }, { assigned_to_id: null }];
  }
  const tasks = await WarehouseTask.findAll({
    where,
    include: [{ model: User, as: "assignedTo", attributes: ["id", "name", "role"] }],
    order: [["created_at", "DESC"]],
    limit: 50,
  });
  res.json({ success: true, data: { tasks } });
});

const createTask = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const { taskType, referenceType, referenceId, assignedToId = null, notes } = req.body;
  if (!taskType) throw new AppError("taskType is required", 400, "MISSING_FIELDS");
  const task = await WarehouseTask.create({
    warehouse_id: centralWh.id,
    task_type: taskType,
    reference_type: referenceType || null,
    reference_id: referenceId || null,
    assigned_to_id: assignedToId,
    assigned_by_id: req.user.id,
    status: assignedToId ? "ASSIGNED" : "PENDING",
    notes: notes || null,
  });
  res.status(201).json({ success: true, data: { task } });
});

const updateWarehouseSettings = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const { name, address, city, state, pincode } = req.body;
  await centralWh.update({
    ...(name ? { name } : {}),
    ...(address ? { address } : {}),
    ...(city ? { city } : {}),
    ...(state ? { state } : {}),
    ...(pincode ? { pincode } : {}),
  });
  res.json({ success: true, message: "Central warehouse settings updated", data: { warehouse: centralWh } });
});

const getWholesaleOrders = asyncHandler(async (req, res) => {
  const { status = "ALL", search = "", dateFrom, dateTo } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const offset = (page - 1) * limit;

  const where = {};
  if (status && status !== "ALL") {
    if (status === "PENDING_CONFIRMATION") {
      where.status = { [Op.in]: ["SUBMITTED", "UNDER_REVIEW", "PAYMENT_PENDING"] };
    } else if (status === "DISPATCHED") {
      where.status = { [Op.in]: ["IN_TRANSIT", "DELIVERED", "COLLECTED"] };
    } else {
      where.status = status;
    }
  }
  if (dateFrom || dateTo) {
    where.created_at = {};
    if (dateFrom) where.created_at[Op.gte] = new Date(dateFrom);
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      where.created_at[Op.lte] = end;
    }
  }
  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    where[Op.or] = [
      { po_number: { [Op.like]: q } },
      { "$shop.name$": { [Op.like]: q } },
    ];
  }

  const [{ count, rows }, allStatusRows] = await Promise.all([
    PurchaseOrder.findAndCountAll({
      where,
      include: [
        {
          model: Shop,
          as: "shop",
          attributes: ["id", "name", "phone", "address", "city", "pincode"],
          include: [{ model: User, as: "owner", attributes: ["id", "name", "phone", "email"] }],
        },
        {
          model: PurchaseOrderItem,
          as: "items",
          include: [
            {
              model: Product,
              as: "product",
              attributes: ["id", "name", "sku", "image", "unit", "unit_value"],
              include: [{ model: Category, as: "category", attributes: ["id", "name", "image"] }],
            },
          ],
        },
        { model: WarehousePackage, as: "packages" },
        { model: B2BDelivery, as: "b2bDelivery" },
      ],
      order: [["created_at", "DESC"]],
      limit,
      offset,
      distinct: true,
      subQuery: false,
    }),
    PurchaseOrder.findAll({ attributes: ["status"] }),
  ]);

  const counts = {
    ALL: allStatusRows.length,
    SUBMITTED: 0,
    PENDING_CONFIRMATION: 0,
    CONFIRMED: 0,
    PICKING: 0,
    PACKED: 0,
    READY_FOR_PICKUP: 0,
    READY_FOR_DISPATCH: 0,
    DISPATCHED: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  };
  for (const r of allStatusRows) {
    if (r.status === "SUBMITTED") counts.SUBMITTED++;
    if (["SUBMITTED", "UNDER_REVIEW", "PAYMENT_PENDING"].includes(r.status)) counts.PENDING_CONFIRMATION++;
    if (["CONFIRMED", "PAID"].includes(r.status)) counts.CONFIRMED++;
    if (r.status === "PICKING") counts.PICKING++;
    if (r.status === "PACKED" || r.status === "PARTIALLY_FULFILLED") counts.PACKED++;
    if (r.status === "READY_FOR_PICKUP") counts.READY_FOR_PICKUP++;
    if (r.status === "READY_FOR_DISPATCH") counts.READY_FOR_DISPATCH++;
    if (["IN_TRANSIT", "DELIVERED", "COLLECTED"].includes(r.status)) counts.DISPATCHED++;
    if (r.status === "COMPLETED") counts.COMPLETED++;
    if (r.status === "CANCELLED") counts.CANCELLED++;
  }

  res.json({
    success: true,
    data: {
      orders: rows,
      counts,
      pagination: { total: count, page, limit, pages: Math.ceil(count / limit) },
    },
  });
});

const getWholesaleOrderById = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findByPk(req.params.poId, {
    include: [
      {
        model: Shop,
        as: "shop",
        attributes: ["id", "name", "phone", "email", "address", "city", "state", "pincode"],
        include: [{ model: User, as: "owner", attributes: ["id", "name", "phone", "email"] }],
      },
      {
        model: PurchaseOrderItem,
        as: "items",
        include: [
          {
            model: Product,
            as: "product",
            attributes: ["id", "name", "sku", "image", "unit", "unit_value"],
            include: [{ model: Category, as: "category", attributes: ["id", "name", "image"] }],
          },
        ],
      },
      { model: PurchaseOrderStatusHistory, as: "statusHistory" },
      { model: WarehousePackage, as: "packages" },
      { model: B2BDelivery, as: "b2bDelivery" },
    ],
  });
  if (!po) throw new AppError("Wholesale order not found", 404, "PO_NOT_FOUND");
  res.json({ success: true, data: { order: po } });
});

module.exports = {
  getDashboard,
  getWholesaleOrders,
  getWholesaleOrderById,
  getLocations,
  createLocation,
  getGoodsReceipts,
  createGoodsReceipt,
  pickPurchaseOrder,
  packPurchaseOrder,
  dispatchPurchaseOrder,
  verifyWarehousePickup,
  getAdjustments,
  submitAdjustmentRequest,
  reviewAdjustmentRequest,
  getReturnInspections,
  inspectReturn,
  getTasks,
  createTask,
  updateWarehouseSettings,
};
