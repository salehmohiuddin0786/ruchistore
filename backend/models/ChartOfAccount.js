const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "ChartOfAccount",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      code: { type: DataTypes.STRING(20), allowNull: false, unique: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      account_group: {
        type: DataTypes.ENUM("ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"),
        allowNull: false,
      },
      sub_type: { type: DataTypes.STRING(60), allowNull: false },
      normal_balance: { type: DataTypes.ENUM("DEBIT", "CREDIT"), allowNull: false },
      is_system: { type: DataTypes.BOOLEAN, defaultValue: false },
      is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    },
    {
      tableName: "chart_of_accounts",
      timestamps: true,
      underscored: true,
      indexes: [{ unique: true, fields: ["code"] }, { fields: ["account_group"] }],
    }
  );
};
