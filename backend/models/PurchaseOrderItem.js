const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const PurchaseOrderItem = sequelize.define(
    "PurchaseOrderItem",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      purchase_order_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      sku: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      ordered_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      fulfilled_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      unit_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      gst_rate: {
        type: DataTypes.DECIMAL(5, 2),
        defaultValue: 5.0,
      },
      tax_amount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.0,
      },
      total_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      applied_rule: {
        type: DataTypes.STRING(40),
        allowNull: true,
      },
    },
    {
      tableName: "purchase_order_items",
      timestamps: true,
      underscored: true,
      indexes: [
        { fields: ["purchase_order_id"] },
        { fields: ["product_id"] },
      ],
    }
  );

  return PurchaseOrderItem;
};
