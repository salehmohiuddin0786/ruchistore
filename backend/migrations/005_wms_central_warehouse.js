const { DataTypes } = require("sequelize");

/**
 * Reversible Migration 005 — Single-Central-Warehouse WMS Foundations:
 * - Extends users.role ENUM with WAREHOUSE_MANAGER
 * - Adds quarantined_qty & location_id to inventory_balances
 * - Adds order_type (B2B_WHOLESALE | B2C_REPLENISHMENT) to purchase_orders
 * - Adds document_url to goods_receipts
 * - Creates warehouse_locations, stock_adjustment_requests, warehouse_packages, warehouse_tasks, return_inspections
 * - Seeds ONE Central Warehouse (RUCHI-CENTRAL-WH-01) and default storage locations idempotently
 */
async function up(sequelize) {
  const qi = sequelize.getQueryInterface();
  const transaction = await sequelize.transaction();

  try {
    await qi.changeColumn(
      "users",
      "role",
      {
        type: DataTypes.ENUM(
          "CUSTOMER",
          "SHOP_OWNER",
          "DELIVERY_PARTNER",
          "WAREHOUSE_STAFF",
          "WAREHOUSE_MANAGER",
          "FINANCE_ADMIN",
          "ADMIN"
        ),
        allowNull: false,
        defaultValue: "CUSTOMER",
      },
      { transaction }
    );

    const ibCols = await qi.describeTable("inventory_balances");
    if (!ibCols.quarantined_qty) {
      await qi.addColumn(
        "inventory_balances",
        "quarantined_qty",
        { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        { transaction }
      );
    }
    if (!ibCols.location_id) {
      await qi.addColumn(
        "inventory_balances",
        "location_id",
        { type: DataTypes.INTEGER, allowNull: true },
        { transaction }
      );
    }

    const poCols = await qi.describeTable("purchase_orders");
    if (!poCols.order_type) {
      await qi.addColumn(
        "purchase_orders",
        "order_type",
        {
          type: DataTypes.ENUM("B2B_WHOLESALE", "B2C_REPLENISHMENT"),
          allowNull: false,
          defaultValue: "B2B_WHOLESALE",
        },
        { transaction }
      );
    }

    const grnCols = await qi.describeTable("goods_receipts");
    if (!grnCols.document_url) {
      await qi.addColumn(
        "goods_receipts",
        "document_url",
        { type: DataTypes.STRING, allowNull: true },
        { transaction }
      );
    }

    await transaction.commit();

    const {
      Warehouse,
      WarehouseLocation,
      StockAdjustmentRequest,
      WarehousePackage,
      WarehouseTask,
      ReturnInspection,
    } = require("../models");

    for (const model of [
      WarehouseLocation,
      StockAdjustmentRequest,
      WarehousePackage,
      WarehouseTask,
      ReturnInspection,
    ]) {
      await model.sync({ alter: false });
    }

    // Seed ONE Central Warehouse idempotently
    const [centralWh] = await Warehouse.findOrCreate({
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
    });

    const defaultLocations = [
      { zone: "Z1-DRY", rack: "R1", shelf: "S1", bin: "B1", location_code: "Z1-R1-S1-B1", capacity: 1000 },
      { zone: "Z1-DRY", rack: "R1", shelf: "S1", bin: "B2", location_code: "Z1-R1-S1-B2", capacity: 1000 },
      { zone: "Z2-COLD", rack: "R1", shelf: "S1", bin: "B1", location_code: "Z2-R1-S1-B1", capacity: 500 },
      { zone: "Z3-QUARANTINE", rack: "Q1", shelf: "S1", bin: "B1", location_code: "Z3-Q1-S1-B1", capacity: 250 },
    ];
    for (const loc of defaultLocations) {
      await WarehouseLocation.findOrCreate({
        where: { location_code: loc.location_code },
        defaults: { ...loc, warehouse_id: centralWh.id, is_active: true },
      });
    }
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
    "return_inspections",
    "warehouse_tasks",
    "warehouse_packages",
    "stock_adjustment_requests",
    "warehouse_locations",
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
      console.log(`✅ Migration 005 (${direction}) completed`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Migration 005 failed:", err);
      process.exit(1);
    });
}
