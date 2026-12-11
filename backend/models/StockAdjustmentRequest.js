const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const StockAdjustmentRequest = sequelize.define(
    "StockAdjustmentRequest",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      balance_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      sku: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      recorded_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      counted_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      difference_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      reason: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      evidence_url: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      requested_by_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM("PENDING", "APPROVED", "REJECTED"),
        defaultValue: "PENDING",
      },
      reviewed_by_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      decision_notes: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      reviewed_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: "stock_adjustment_requests",
      timestamps: true,
      underscored: true,
      indexes: [
        { fields: ["balance_id"] },
        { fields: ["status"] },
        { fields: ["requested_by_id"] },
      ],
    }
  );

  return StockAdjustmentRequest;
};
