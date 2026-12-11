const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const B2BCartItem = sequelize.define(
    "B2BCartItem",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      cart_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
    },
    {
      tableName: "b2b_cart_items",
      timestamps: true,
      underscored: true,
      indexes: [{ unique: true, fields: ["cart_id", "product_id"] }],
    }
  );

  return B2BCartItem;
};
