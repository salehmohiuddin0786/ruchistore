/**
 * Reversible Migration 007: Shop Staff Table (shop-scoped tenant-isolated staff)
 */
async function up(sequelize) {
  const { ShopStaff } = require("../models");
  await ShopStaff.sync({ alter: false });
}

async function down(sequelize) {
  await sequelize.getQueryInterface().dropTable("shop_staff");
}

module.exports = { up, down };

if (require.main === module) {
  const { sequelize } = require("../config/db");
  const direction = process.argv[2] === "down" ? "down" : "up";
  (direction === "down" ? down(sequelize) : up(sequelize))
    .then(() => {
      console.log(`✅ Migration 007 (${direction}) completed`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Migration 007 failed:", err);
      process.exit(1);
    });
}
