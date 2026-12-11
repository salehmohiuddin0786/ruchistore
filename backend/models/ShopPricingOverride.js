const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const ShopPricingOverride = sequelize.define(
    "ShopPricingOverride",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      shop_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      negotiated_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      valid_until: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },
    },
    {
      tableName: "shop_pricing_overrides",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["shop_id", "product_id"] },
      ],
    }
  );

  return ShopPricingOverride;
};
