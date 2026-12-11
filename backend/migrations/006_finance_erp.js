/**
 * Reversible Phase 8 Migration: Finance ERP Tables
 * Additive only: creates chart_of_accounts, finance_accounts, finance_transactions,
 * journal_entries, journal_entry_lines, fiscal_periods, finance_budgets, bank_reconciliation_items
 */
async function up(sequelize) {
  const {
    ChartOfAccount,
    FinanceAccount,
    FinanceTransaction,
    JournalEntry,
    JournalEntryLine,
    FiscalPeriod,
    FinanceBudget,
    BankReconciliationItem,
  } = require("../models");

  for (const model of [
    ChartOfAccount,
    FinanceAccount,
    FiscalPeriod,
    FinanceTransaction,
    JournalEntry,
    JournalEntryLine,
    FinanceBudget,
    BankReconciliationItem,
  ]) {
    await model.sync({ alter: false });
  }
}

async function down(sequelize) {
  const qi = sequelize.getQueryInterface();
  for (const table of [
    "bank_reconciliation_items",
    "finance_budgets",
    "journal_entry_lines",
    "journal_entries",
    "finance_transactions",
    "fiscal_periods",
    "finance_accounts",
    "chart_of_accounts",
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
      console.log(`✅ Migration 006 (${direction}) completed`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Migration 006 failed:", err);
      process.exit(1);
    });
}
