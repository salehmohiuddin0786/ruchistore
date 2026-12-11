const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const ShopPayout = sequelize.define(
    "ShopPayout",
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
      requested_by_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      reference_id: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      payout_method: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM("PROCESSING", "COMPLETED", "FAILED"),
        defaultValue: "PROCESSING",
      },
    },
    {
      tableName: "shop_payouts",
      timestamps: true,
      underscored: true,
      indexes: [
        { fields: ["shop_id"] },
        { fields: ["status"] },
      ],
    }
  );

  return ShopPayout;
};
