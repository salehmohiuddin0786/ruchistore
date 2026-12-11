const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const PriceTier = sequelize.define(
    "PriceTier",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      wholesale_price_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      min_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      max_qty: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      unit_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      discount_percent: {
        type: DataTypes.DECIMAL(5, 2),
        defaultValue: 0.0,
      },
    },
    {
      tableName: "price_tiers",
      timestamps: true,
      underscored: true,
      indexes: [{ fields: ["wholesale_price_id"] }],
    }
  );

  return PriceTier;
};
