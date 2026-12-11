const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "BankReconciliationItem",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      finance_account_id: { type: DataTypes.INTEGER, allowNull: false },
      statement_date: { type: DataTypes.DATEONLY, allowNull: false },
      reference_number: { type: DataTypes.STRING(80), allowNull: true },
      description: { type: DataTypes.STRING(255), allowNull: false },
      amount_paise: { type: DataTypes.BIGINT, allowNull: false },
      direction: { type: DataTypes.ENUM("CREDIT", "DEBIT"), allowNull: false },
      matched_transaction_id: { type: DataTypes.INTEGER, allowNull: true },
      status: { type: DataTypes.ENUM("UNMATCHED", "MATCHED", "DUPLICATE"), allowNull: false, defaultValue: "UNMATCHED" },
      reconciled_by_id: { type: DataTypes.INTEGER, allowNull: true },
      reconciled_at: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: "bank_reconciliation_items",
      timestamps: true,
      underscored: true,
      indexes: [{ fields: ["finance_account_id", "status"] }],
    }
  );
};
