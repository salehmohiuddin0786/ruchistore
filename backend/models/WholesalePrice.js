const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const WholesalePrice = sequelize.define(
    "WholesalePrice",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true,
      },
      base_wholesale_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      moq: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      max_qty: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },
    },
    {
      tableName: "wholesale_prices",
      timestamps: true,
      underscored: true,
      indexes: [{ unique: true, fields: ["product_id"] }],
    }
  );

  return WholesalePrice;
};
