/**
 * Reversible Phase 5 Migration:
 * Creates b2b_carts, b2b_cart_items, purchase_orders, purchase_order_items, purchase_order_status_histories
 */
async function up(sequelize) {
  const {
    B2BCart,
    B2BCartItem,
    PurchaseOrder,
    PurchaseOrderItem,
    PurchaseOrderStatusHistory,
  } = require("../models");

  for (const model of [
    B2BCart,
    B2BCartItem,
    PurchaseOrder,
    PurchaseOrderItem,
    PurchaseOrderStatusHistory,
  ]) {
    await model.sync({ alter: false });
  }
}

async function down(sequelize) {
  const qi = sequelize.getQueryInterface();
  for (const table of [
    "purchase_order_status_histories",
    "purchase_order_items",
    "purchase_orders",
    "b2b_cart_items",
    "b2b_carts",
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
      console.log(`✅ Migration 002 (${direction}) completed`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Migration 002 failed:", err);
      process.exit(1);
    });
}
