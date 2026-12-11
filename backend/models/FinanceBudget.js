const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "FinanceBudget",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(120), allowNull: false },
      category: { type: DataTypes.STRING(80), allowNull: false },
      department: { type: DataTypes.STRING(80), allowNull: true, defaultValue: "Operations" },
      period_type: { type: DataTypes.ENUM("MONTHLY", "ANNUAL"), allowNull: false, defaultValue: "MONTHLY" },
      period_key: { type: DataTypes.STRING(20), allowNull: false },
      limit_paise: { type: DataTypes.BIGINT, allowNull: false },
      warning_threshold_pct: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 80 },
      is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    },
    {
      tableName: "finance_budgets",
      timestamps: true,
      underscored: true,
      indexes: [{ fields: ["period_key", "category"] }],
    }
  );
};
