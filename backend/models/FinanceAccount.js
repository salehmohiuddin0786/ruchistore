const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "FinanceAccount",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(120), allowNull: false },
      account_type: {
        type: DataTypes.ENUM("CASH", "BANK", "UPI", "PAYMENT_GATEWAY", "OTHER"),
        allowNull: false,
      },
      masked_identifier: { type: DataTypes.STRING(60), allowNull: true },
      coa_account_id: { type: DataTypes.INTEGER, allowNull: true },
      opening_balance_paise: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      current_balance_paise: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    },
    {
      tableName: "finance_accounts",
      timestamps: true,
      underscored: true,
      indexes: [{ fields: ["account_type"] }],
    }
  );
};
