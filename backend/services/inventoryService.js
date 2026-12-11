const {
  Product,
  Inventory,
  InventoryTransaction,
  InventoryBalance,
  StockMovement,
  OrderItemAllocation,
} = require("../models");
const { AppError } = require("../middleware/error.middleware");

const getProductId = (item) => {
  return item.productId || item.product_id || (item.product && item.product.id);
};

/**
 * Reserves inventory inside a transaction with row-level locks
 */
const reserveInventory = async (items, orderId, shopId, transaction) => {
  for (const item of items) {
    const qty = parseInt(item.quantity, 10);
    const productId = getProductId(item);

    if (!productId) {
      throw new AppError("Invalid product in inventory reservation", 400, "INVALID_PRODUCT_DATA");
    }

    // Lock the product row
    const product = await Product.findByPk(productId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!product) {
      throw new AppError(`Product #${productId} not found`, 404, "PRODUCT_NOT_FOUND");
    }

    if (!product.is_available) {
      throw new AppError(`Product '${product.name}' is currently unavailable`, 400, "PRODUCT_UNAVAILABLE");
    }

    const availableStock = product.stock_quantity - product.reserved_quantity;
    if (availableStock < qty) {
      throw new AppError(
        `Insufficient stock for '${product.name}'. Available: ${Math.max(0, availableStock)}, requested: ${qty}`,
        400,
        "OUT_OF_STOCK"
      );
    }

    // Update reservation
    await product.increment({ reserved_quantity: qty }, { transaction });

    // Sync Inventory model if present
    const inventory = await Inventory.findOne({
      where: { product_id: productId, shop_id: shopId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (inventory) {
      await inventory.increment({ reserved_quantity: qty }, { transaction });
    }

    // Write audit ledger
    await InventoryTransaction.create(
      {
        product_id: productId,
        shop_id: shopId,
        order_id: orderId,
        type: "RESERVED",
        quantity: qty,
        balance_after: product.stock_quantity - (product.reserved_quantity + qty),
        notes: `Reserved for Order #${orderId}`,
      },
      { transaction }
    );
  }
};

/**
 * Deducts reserved inventory upon successful delivery
 */
const deductInventory = async (items, orderId, shopId, transaction) => {
  for (const item of items) {
    const qty = parseInt(item.quantity, 10);
    const productId = getProductId(item);

    const product = await Product.findByPk(productId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (product) {
      const newStock = Math.max(0, product.stock_quantity - qty);
      const newReserved = Math.max(0, product.reserved_quantity - qty);
      await product.update(
        {
          stock_quantity: newStock,
          reserved_quantity: newReserved,
        },
        { transaction }
      );

      const inventory = await Inventory.findOne({
        where: { product_id: productId, shop_id: shopId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (inventory) {
        await inventory.update(
          {
            stock_quantity: newStock,
            reserved_quantity: newReserved,
          },
          { transaction }
        );
      }

      await InventoryTransaction.create(
        {
          product_id: productId,
          shop_id: shopId,
          order_id: orderId,
          type: "DEDUCTED",
          quantity: qty,
          balance_after: newStock - newReserved,
          notes: `Deducted on Delivery for Order #${orderId}`,
        },
        { transaction }
      );
    }

    if (item.id) {
      const allocations = await OrderItemAllocation.findAll({
        where: { order_item_id: item.id },
        transaction,
      });
      for (const alloc of allocations) {
        await applyBalanceMovement({
          balanceId: alloc.balance_id,
          movementType: "DEDUCTED",
          quantity: alloc.quantity,
          referenceType: "B2C_ORDER",
          referenceId: orderId,
          notes: `Deducted on Delivery for Order #${orderId}`,
          transaction,
        });
      }
    }
  }
};

/**
 * Releases reserved inventory upon order cancellation or rejection
 */
const releaseInventory = async (items, orderId, shopId, transaction) => {
  for (const item of items) {
    const qty = parseInt(item.quantity, 10);
    const productId = getProductId(item);

    const product = await Product.findByPk(productId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (product) {
      const newReserved = Math.max(0, product.reserved_quantity - qty);
      await product.update({ reserved_quantity: newReserved }, { transaction });

      const inventory = await Inventory.findOne({
        where: { product_id: productId, shop_id: shopId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (inventory) {
        await inventory.update({ reserved_quantity: newReserved }, { transaction });
      }

      await InventoryTransaction.create(
        {
          product_id: productId,
          shop_id: shopId,
          order_id: orderId,
          type: "RELEASED",
          quantity: qty,
          balance_after: product.stock_quantity - newReserved,
          notes: `Released after Cancellation of Order #${orderId}`,
        },
        { transaction }
      );
    }

    if (item.id) {
      const allocations = await OrderItemAllocation.findAll({
        where: { order_item_id: item.id },
        transaction,
      });
      for (const alloc of allocations) {
        await applyBalanceMovement({
          balanceId: alloc.balance_id,
          movementType: "RELEASED",
          quantity: alloc.quantity,
          referenceType: "B2C_ORDER",
          referenceId: orderId,
          notes: `Released after Cancellation of Order #${orderId}`,
          transaction,
        });
      }
    }
  }
};

/**
 * Computes sellable available quantity:
 * physical - reserved - damaged - quarantined (and 0 if batch is expired)
 */
const isBalanceExpired = (balance) => {
  if (!balance?.expiry_date) return false;
  const today = new Date().toISOString().slice(0, 10);
  return String(balance.expiry_date).slice(0, 10) < today;
};

const getAvailableQty = (balance) => {
  if (!balance || isBalanceExpired(balance)) return 0;
  return Math.max(
    0,
    (balance.physical_qty || 0) -
      (balance.reserved_qty || 0) -
      (balance.damaged_qty || 0) -
      (balance.quarantined_qty || 0)
  );
};

/**
 * Pure planner: allocates requestedQty across SHOP_OWNED and RUCHI_SUPPLIED balances
 * without duplicating physical stock.
 */
const planMultiSourceAllocation = (balances, requestedQty, preferredOrder = ["SHOP_OWNED", "RUCHI_SUPPLIED"]) => {
  const qtyNeeded = parseInt(requestedQty, 10);
  if (!qtyNeeded || qtyNeeded <= 0) {
    throw new AppError("Requested quantity must be positive", 400, "INVALID_QUANTITY");
  }

  const ordered = [...(balances || [])].sort((a, b) => {
    const idxA = preferredOrder.indexOf(a.stock_source);
    const idxB = preferredOrder.indexOf(b.stock_source);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  let remaining = qtyNeeded;
  const allocations = [];

  for (const bal of ordered) {
    if (remaining <= 0) break;
    const avail = getAvailableQty(bal);
    if (avail <= 0) continue;

    const take = Math.min(avail, remaining);
    allocations.push({
      balanceId: bal.id,
      stockSource: bal.stock_source,
      quantity: take,
      unitCost: bal.purchase_cost !== undefined && bal.purchase_cost !== null ? Number(bal.purchase_cost) : null,
    });
    remaining -= take;
  }

  if (remaining > 0) {
    throw new AppError(`Insufficient multi-source inventory. Short by ${remaining} unit(s).`, 400, "OUT_OF_STOCK");
  }

  const distinctSources = new Set(allocations.map((a) => a.stockSource));
  const primarySource = distinctSources.size > 1 ? "MIXED" : allocations[0].stockSource;

  return {
    allocations,
    primarySource,
    totalAllocated: qtyNeeded,
  };
};

/**
 * Applies an atomic, locked movement to an InventoryBalance and writes an immutable StockMovement ledger row.
 */
const applyBalanceMovement = async ({
  balanceId,
  movementType,
  quantity,
  referenceType = null,
  referenceId = null,
  performedById = null,
  notes = null,
  transaction,
}) => {
  const qty = parseInt(quantity, 10);
  if (!qty || qty <= 0) {
    throw new AppError("Movement quantity must be positive", 400, "INVALID_QUANTITY");
  }

  const balance = await InventoryBalance.findByPk(balanceId, {
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!balance) {
    throw new AppError("Inventory balance record not found", 404, "BALANCE_NOT_FOUND");
  }

  const physicalBefore = balance.physical_qty;
  const reservedBefore = balance.reserved_qty;
  let physicalAfter = physicalBefore;
  let reservedAfter = reservedBefore;
  let damagedAfter = balance.damaged_qty;
  let quarantinedAfter = balance.quarantined_qty || 0;

  switch (movementType) {
    case "STOCK_IN":
    case "TRANSFER_IN":
    case "RETURN_IN":
      physicalAfter += qty;
      break;
    case "STOCK_OUT":
    case "TRANSFER_OUT":
      if (getAvailableQty(balance) < qty) {
        throw new AppError("Insufficient available stock for stock-out", 400, "OUT_OF_STOCK");
      }
      physicalAfter -= qty;
      break;
    case "RESERVED":
      if (getAvailableQty(balance) < qty) {
        throw new AppError("Insufficient available stock to reserve", 400, "OUT_OF_STOCK");
      }
      reservedAfter += qty;
      break;
    case "RELEASED":
      reservedAfter = Math.max(0, reservedBefore - qty);
      break;
    case "DEDUCTED":
      physicalAfter = Math.max(0, physicalBefore - qty);
      reservedAfter = Math.max(0, reservedBefore - qty);
      break;
    case "DAMAGED":
      if (getAvailableQty(balance) < qty) {
        throw new AppError("Insufficient available stock to mark damaged", 400, "OUT_OF_STOCK");
      }
      damagedAfter += qty;
      break;
    case "QUARANTINE":
      if (getAvailableQty(balance) < qty) {
        throw new AppError("Insufficient available stock to quarantine", 400, "OUT_OF_STOCK");
      }
      quarantinedAfter += qty;
      break;
    case "ADJUSTMENT":
      physicalAfter = Math.max(0, physicalBefore + qty);
      break;
    default:
      throw new AppError(`Unsupported movement type: ${movementType}`, 400, "INVALID_MOVEMENT_TYPE");
  }

  await balance.update(
    {
      physical_qty: physicalAfter,
      reserved_qty: reservedAfter,
      damaged_qty: damagedAfter,
      quarantined_qty: quarantinedAfter,
    },
    { transaction }
  );

  const movement = await StockMovement.create(
    {
      balance_id: balance.id,
      product_id: balance.product_id,
      movement_type: movementType,
      quantity: qty,
      physical_before: physicalBefore,
      physical_after: physicalAfter,
      reserved_before: reservedBefore,
      reserved_after: reservedAfter,
      reference_type: referenceType,
      reference_id: referenceId,
      performed_by_id: performedById,
      notes,
    },
    { transaction }
  );

  return { balance, movement };
};

/**
 * Allocates multi-source InventoryBalance rows (SHOP_OWNED + RUCHI_SUPPLIED) for a B2C OrderItem.
 * Falls back gracefully (returns null) if no centralized InventoryBalance rows exist yet for the product.
 */
const allocateBalancesForOrderItem = async ({ orderItem, shopId, orderId, performedById = null, transaction }) => {
  const balances = await InventoryBalance.findAll({
    where: {
      product_id: orderItem.product_id,
      owner_type: "SHOP",
      shop_id: shopId,
    },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });

  if (!balances || balances.length === 0) {
    return null;
  }

  const totalAvail = balances.reduce((sum, b) => sum + getAvailableQty(b), 0);
  if (totalAvail < orderItem.quantity) {
    // Do not block legacy orders if centralized balance hasn't been synced for a manual restock yet
    return null;
  }

  const plan = planMultiSourceAllocation(balances, orderItem.quantity);
  let totalCost = 0;
  let hasCost = false;

  for (const alloc of plan.allocations) {
    await applyBalanceMovement({
      balanceId: alloc.balanceId,
      movementType: "RESERVED",
      quantity: alloc.quantity,
      referenceType: "B2C_ORDER",
      referenceId: orderId,
      performedById,
      notes: `Allocated ${alloc.stockSource} for Order #${orderId}`,
      transaction,
    });

    await OrderItemAllocation.create(
      {
        order_item_id: orderItem.id,
        balance_id: alloc.balanceId,
        stock_source: alloc.stockSource,
        quantity: alloc.quantity,
        unit_cost: alloc.unitCost,
      },
      { transaction }
    );

    if (alloc.unitCost !== null) {
      totalCost += alloc.unitCost * alloc.quantity;
      hasCost = true;
    }
  }

  const avgCost = hasCost ? Math.round((totalCost / orderItem.quantity) * 100) / 100 : null;
  await orderItem.update(
    {
      primary_source: plan.primarySource,
      cost_price: avgCost,
    },
    { transaction }
  );

  return plan;
};

module.exports = {
  reserveInventory,
  deductInventory,
  releaseInventory,
  getAvailableQty,
  planMultiSourceAllocation,
  applyBalanceMovement,
  allocateBalancesForOrderItem,
};
