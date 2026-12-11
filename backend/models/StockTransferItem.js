const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "StockTransferItem",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      stock_transfer_id: { type: DataTypes.INTEGER, allowNull: false },
      product_id: { type: DataTypes.INTEGER, allowNull: false },
      sku: { type: DataTypes.STRING(80), allowNull: true },
      product_name: { type: DataTypes.STRING(200), allowNull: false },
      requested_qty: { type: DataTypes.INTEGER, allowNull: false },
      approved_qty: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      dispatched_qty: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      delivered_qty: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      damaged_qty: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      missing_qty: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      in_transit_qty: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      batch_number: { type: DataTypes.STRING(100), allowNull: true },
    },
    {
      tableName: "stock_transfer_items",
      timestamps: true,
      underscored: true,
      indexes: [{ fields: ["stock_transfer_id"] }, { fields: ["product_id"] }],
    }
  );
};
