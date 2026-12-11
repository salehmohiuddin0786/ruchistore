const { DataTypes } = require("sequelize");

/**
 * Reversible Phase 3 Migration:
 * - Extends users, products, order_items additively
 * - Creates warehouses, inventory_balances, stock_movements, order_item_allocations,
 *   wholesale_prices, price_tiers, shop_pricing_overrides
 * - Non-destructively backfills existing inventory rows into inventory_balances (SHOP_OWNED)
 */
async function up(sequelize) {
  const qi = sequelize.getQueryInterface();
  const transaction = await sequelize.transaction();

  try {
    // 1. Additive columns on users
    const userCols = await qi.describeTable("users");
    await qi.changeColumn(
      "users",
      "role",
      {
        type: DataTypes.ENUM("CUSTOMER", "SHOP_OWNER", "DELIVERY_PARTNER", "WAREHOUSE_STAFF", "FINANCE_ADMIN", "ADMIN"),
        allowNull: false,
        defaultValue: "CUSTOMER",
      },
      { transaction }
    );
    if (!userCols.soft_deleted_at) {
      await qi.addColumn("users", "soft_deleted_at", { type: DataTypes.DATE, allowNull: true }, { transaction });
    }

    // 2. Additive columns on products
    const productCols = await qi.describeTable("products");
    await qi.changeColumn("products", "shop_id", { type: DataTypes.INTEGER, allowNull: true }, { transaction });
    if (!productCols.is_b2b_enabled) {
      await qi.addColumn("products", "is_b2b_enabled", { type: DataTypes.BOOLEAN, defaultValue: false }, { transaction });
    }
    if (!productCols.is_b2c_enabled) {
      await qi.addColumn("products", "is_b2c_enabled", { type: DataTypes.BOOLEAN, defaultValue: true }, { transaction });
    }
    if (!productCols.hsn_code) {
      await qi.addColumn("products", "hsn_code", { type: DataTypes.STRING(20), allowNull: true }, { transaction });
    }
    if (!productCols.gst_rate) {
      await qi.addColumn("products", "gst_rate", { type: DataTypes.DECIMAL(5, 2), defaultValue: 5.0 }, { transaction });
    }
    if (!productCols.moq) {
      await qi.addColumn("products", "moq", { type: DataTypes.INTEGER, defaultValue: 1 }, { transaction });
    }
    if (!productCols.cost_price) {
      await qi.addColumn("products", "cost_price", { type: DataTypes.DECIMAL(10, 2), allowNull: true }, { transaction });
    }

    // 3. Additive columns on order_items
    const orderItemCols = await qi.describeTable("order_items");
    if (!orderItemCols.cost_price) {
      await qi.addColumn("order_items", "cost_price", { type: DataTypes.DECIMAL(10, 2), allowNull: true }, { transaction });
    }
    if (!orderItemCols.primary_source) {
      await qi.addColumn(
        "order_items",
        "primary_source",
        { type: DataTypes.ENUM("SHOP_OWNED", "RUCHI_SUPPLIED", "MIXED"), allowNull: true },
        { transaction }
      );
    }

    await transaction.commit();

    // 4. Sync new Phase 3 tables non-destructively (alter: false)
    const {
      ShopPayout,
      Warehouse,
      InventoryBalance,
      StockMovement,
      OrderItemAllocation,
      WholesalePrice,
      PriceTier,
      ShopPricingOverride,
    } = require("../models");

    for (const model of [
      ShopPayout,
      Warehouse,
      InventoryBalance,
      StockMovement,
      OrderItemAllocation,
      WholesalePrice,
      PriceTier,
      ShopPricingOverride,
    ]) {
      await model.sync({ alter: false });
    }

    // 5. Idempotent backfill of existing inventory -> inventory_balances (SHOP_OWNED)
    await sequelize.query(`
      INSERT INTO inventory_balances (
        product_id, owner_type, owner_id, shop_id, stock_source,
        physical_qty, reserved_qty, damaged_qty, low_stock_threshold, created_at, updated_at
      )
      SELECT
        i.product_id, 'SHOP', i.shop_id, i.shop_id, 'SHOP_OWNED',
        i.stock_quantity, i.reserved_quantity, 0, i.low_stock_threshold, NOW(), NOW()
      FROM inventory i
      WHERE NOT EXISTS (
        SELECT 1 FROM inventory_balances ib
        WHERE ib.product_id = i.product_id
          AND ib.owner_type = 'SHOP'
          AND ib.owner_id = i.shop_id
          AND ib.stock_source = 'SHOP_OWNED'
      )
    `);
  } catch (err) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    throw err;
  }
}

async function down(sequelize) {
  const qi = sequelize.getQueryInterface();
  for (const table of [
    "shop_pricing_overrides",
    "price_tiers",
    "wholesale_prices",
    "order_item_allocations",
    "stock_movements",
    "inventory_balances",
    "warehouses",
  ]) {
    await qi.dropTable(table);
  }
}

module.exports = { up, down };

if (require.main === module) {
  const { sequelize } = require("../config/db");
  const direction = process.argv[2] === "down" ? "down" : "up";
  (direction === "down" ? down(sequelize) : up(sequelize))
    .then(() => {
      console.log(`✅ Migration 001 (${direction}) completed`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Migration 001 failed:", err);
      process.exit(1);
    });
}
