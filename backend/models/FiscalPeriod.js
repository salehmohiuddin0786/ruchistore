const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "FiscalPeriod",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(60), allowNull: false, unique: true },
      start_date: { type: DataTypes.DATEONLY, allowNull: false },
      end_date: { type: DataTypes.DATEONLY, allowNull: false },
      status: { type: DataTypes.ENUM("OPEN", "CLOSED"), allowNull: false, defaultValue: "OPEN" },
      closed_by_id: { type: DataTypes.INTEGER, allowNull: true },
      closed_at: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: "fiscal_periods",
      timestamps: true,
      underscored: true,
    }
  );
};
