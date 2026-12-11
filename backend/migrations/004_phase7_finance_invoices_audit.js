/**
 * Reversible Phase 7 Migration:
 * Creates invoices, credit_accounts, credit_transactions, audit_logs
 */
async function up(sequelize) {
  const { Invoice, CreditAccount, CreditTransaction, AuditLog } = require("../models");
  for (const model of [Invoice, CreditAccount, CreditTransaction, AuditLog]) {
    await model.sync({ alter: false });
  }
}

async function down(sequelize) {
  const qi = sequelize.getQueryInterface();
  for (const table of ["audit_logs", "credit_transactions", "credit_accounts", "invoices"]) {
    await qi.dropTable(table);
  }
}

module.exports = { up, down };

if (require.main === module) {
  const { sequelize } = require("../config/db");
  const direction = process.argv[2] === "down" ? "down" : "up";
  (direction === "down" ? down(sequelize) : up(sequelize))
    .then(() => {
      console.log(`✅ Migration 004 (${direction}) completed`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Migration 004 failed:", err);
      process.exit(1);
    });
}
