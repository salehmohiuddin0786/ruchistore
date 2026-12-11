const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const OrderItemAllocation = sequelize.define(
    "OrderItemAllocation",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      order_item_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      balance_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      stock_source: {
        type: DataTypes.ENUM("SHOP_OWNED", "RUCHI_SUPPLIED"),
        allowNull: false,
      },
      quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      unit_cost: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
    },
    {
      tableName: "order_item_allocations",
      timestamps: true,
      underscored: true,
      indexes: [
        { fields: ["order_item_id"] },
        { fields: ["balance_id"] },
      ],
    }
  );

  return OrderItemAllocation;
};
