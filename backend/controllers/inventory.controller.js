const { InventoryBalance, StockMovement, Product, Shop, Warehouse } = require("../models");
const { sequelize } = require("../config/db");
const { AppError, asyncHandler } = require("../middleware/error.middleware");
const { getAvailableQty, applyBalanceMovement } = require("../services/inventoryService");

const resolveShopForRequest = async (req) => {
  if (req.user.role === "ADMIN" && req.query.shopId) {
    const shop = await Shop.findByPk(req.query.shopId);
    if (!shop) throw new AppError("Shop not found", 404, "SHOP_NOT_FOUND");
    return shop;
  }
  const shop = await Shop.findOne({ where: { owner_id: req.user.id } });
  if (!shop) throw new AppError("No shop profile associated with this account", 404, "SHOP_NOT_FOUND");
  return shop;
};

/**
 * GET /api/inventory/shop
 * Lists SHOP_OWNED and RUCHI_SUPPLIED balances separately with available_qty
 */
const getShopInventory = asyncHandler(async (req, res) => {
  const shop = await resolveShopForRequest(req);
  const { source } = req.query;

  const where = { owner_type: "SHOP", shop_id: shop.id };
  if (source && ["SHOP_OWNED", "RUCHI_SUPPLIED"].includes(source)) {
    where.stock_source = source;
  }

  const balances = await InventoryBalance.findAll({
    where,
    include: [
      {
        model: Product,
        as: "product",
        attributes: ["id", "name", "sku", "unit", "unit_value", "price", "discount_price", "image"],
      },
    ],
    order: [["updated_at", "DESC"]],
  });

  const formatted = balances.map((b) => {
    const plain = b.toJSON();
    return {
      ...plain,
      available_qty: getAvailableQty(plain),
    };
  });

  res.json({
    success: true,
    data: {
      shopId: shop.id,
      shopOwned: formatted.filter((b) => b.stock_source === "SHOP_OWNED"),
      ruchiSupplied: formatted.filter((b) => b.stock_source === "RUCHI_SUPPLIED"),
      all: formatted,
    },
  });
});

/**
 * POST /api/inventory/adjust
 * Transactional stock movement (no untracked direct quantity overwrites)
 */
const adjustInventory = asyncHandler(async (req, res) => {
  const { balanceId, movementType, quantity, notes } = req.body;
  if (!balanceId || !movementType || !quantity) {
    throw new AppError("balanceId, movementType, and quantity are required", 400, "MISSING_FIELDS");
  }

  const allowedTypes = ["STOCK_IN", "STOCK_OUT", "DAMAGED", "RETURN_IN", "ADJUSTMENT"];
  if (!allowedTypes.includes(movementType)) {
    throw new AppError("Invalid manual movement type", 400, "INVALID_MOVEMENT_TYPE");
  }

  const balance = await InventoryBalance.findByPk(balanceId);
  if (!balance) {
    throw new AppError("Inventory balance not found", 404, "BALANCE_NOT_FOUND");
  }

  // Enforce strict shop-level & source-level isolation
  if (req.user.role === "SHOP_OWNER") {
    const shop = await Shop.findOne({ where: { owner_id: req.user.id } });
    if (!shop || balance.owner_type !== "SHOP" || balance.shop_id !== shop.id) {
      throw new AppError("You do not have permission to modify this inventory balance", 403, "FORBIDDEN");
    }
    if (balance.stock_source !== "SHOP_OWNED" && movementType !== "DAMAGED") {
      throw new AppError(
        "Ruchi-supplied inventory can only be adjusted via official warehouse receipts or damage reports",
        403,
        "RUCHI_STOCK_LOCKED"
      );
    }
  } else if (["WAREHOUSE_STAFF", "WAREHOUSE_MANAGER"].includes(req.user.role)) {
    if (balance.owner_type !== "WAREHOUSE") {
      throw new AppError("Warehouse personnel can only adjust warehouse inventory", 403, "FORBIDDEN");
    }
  }

  const transaction = await sequelize.transaction();
  let result;
  try {
    result = await applyBalanceMovement({
      balanceId: balance.id,
      movementType,
      quantity,
      referenceType: "MANUAL_ADJUSTMENT",
      performedById: req.user.id,
      notes: notes || `Adjusted by ${req.user.role}`,
      transaction,
    });
    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    throw err;
  }

  res.json({
    success: true,
    message: "Inventory movement recorded successfully",
    data: {
      balance: {
        ...result.balance.toJSON(),
        available_qty: getAvailableQty(result.balance),
      },
      movement: result.movement,
    },
  });
});

/**
 * GET /api/inventory/movements
 * Immutable stock movement ledger
 */
const getMovements = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
  const offset = (page - 1) * limit;

  const balanceWhere = {};
  if (req.user.role === "SHOP_OWNER") {
    const shop = await Shop.findOne({ where: { owner_id: req.user.id } });
    if (!shop) throw new AppError("No shop profile associated with this account", 404, "SHOP_NOT_FOUND");
    balanceWhere.owner_type = "SHOP";
    balanceWhere.shop_id = shop.id;
  } else if (["WAREHOUSE_STAFF", "WAREHOUSE_MANAGER"].includes(req.user.role)) {
    balanceWhere.owner_type = "WAREHOUSE";
  } else if (req.query.shopId) {
    balanceWhere.shop_id = req.query.shopId;
  } else if (req.query.warehouseId) {
    balanceWhere.warehouse_id = req.query.warehouseId;
  }

  const { count, rows } = await StockMovement.findAndCountAll({
    include: [
      {
        model: InventoryBalance,
        as: "balance",
        where: Object.keys(balanceWhere).length > 0 ? balanceWhere : undefined,
        attributes: ["id", "owner_type", "shop_id", "warehouse_id", "stock_source"],
      },
      {
        model: Product,
        as: "product",
        attributes: ["id", "name", "sku"],
      },
    ],
    order: [["created_at", "DESC"]],
    limit,
    offset,
  });

  res.json({
    success: true,
    data: {
      movements: rows,
      pagination: { total: count, page, limit, pages: Math.ceil(count / limit) },
    },
  });
});

module.exports = {
  getShopInventory,
  adjustInventory,
  getMovements,
};
