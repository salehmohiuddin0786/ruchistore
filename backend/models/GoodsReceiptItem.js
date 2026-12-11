const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const GoodsReceiptItem = sequelize.define(
    "GoodsReceiptItem",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      goods_receipt_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      received_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      damaged_qty: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      unit_cost: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
      batch_number: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      expiry_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
    },
    {
      tableName: "goods_receipt_items",
      timestamps: true,
      underscored: true,
      indexes: [
        { fields: ["goods_receipt_id"] },
        { fields: ["product_id"] },
      ],
    }
  );

  return GoodsReceiptItem;
};
