/**
 * Reversible Phase 6 Migration:
 * Creates suppliers, supplier_purchase_orders, goods_receipts, goods_receipt_items, b2b_deliveries
 */
async function up(sequelize) {
  const {
    Supplier,
    SupplierPurchaseOrder,
    GoodsReceipt,
    GoodsReceiptItem,
    B2BDelivery,
  } = require("../models");

  for (const model of [
    Supplier,
    SupplierPurchaseOrder,
    GoodsReceipt,
    GoodsReceiptItem,
    B2BDelivery,
  ]) {
    await model.sync({ alter: false });
  }
}

async function down(sequelize) {
  const qi = sequelize.getQueryInterface();
  for (const table of [
    "b2b_deliveries",
    "goods_receipt_items",
    "goods_receipts",
    "supplier_purchase_orders",
    "suppliers",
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
      console.log(`✅ Migration 003 (${direction}) completed`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Migration 003 failed:", err);
      process.exit(1);
    });
}
