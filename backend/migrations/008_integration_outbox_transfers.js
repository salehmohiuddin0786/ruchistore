/**
 * Reversible Migration 008: Integration Outbox Events + Warehouse-to-Shop Stock Transfers
 */
async function up(sequelize) {
  const { IntegrationEvent, StockTransfer, StockTransferItem } = require("../models");
  for (const model of [IntegrationEvent, StockTransfer, StockTransferItem]) {
    await model.sync({ alter: false });
  }
}

async function down(sequelize) {
  const qi = sequelize.getQueryInterface();
  for (const table of ["stock_transfer_items", "stock_transfers", "integration_events"]) {
    await qi.dropTable(table);
  }
}

module.exports = { up, down };

if (require.main === module) {
  const { sequelize } = require("../config/db");
  const direction = process.argv[2] === "down" ? "down" : "up";
  (direction === "down" ? down(sequelize) : up(sequelize))
    .then(() => {
      console.log(`✅ Migration 008 (${direction}) completed`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Migration 008 failed:", err);
      process.exit(1);
    });
}
