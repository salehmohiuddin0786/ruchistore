const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "ShopStaff",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      shop_id: { type: DataTypes.INTEGER, allowNull: false },
      name: { type: DataTypes.STRING(120), allowNull: false },
      phone: { type: DataTypes.STRING(30), allowNull: true },
      email: { type: DataTypes.STRING(150), allowNull: true },
      staff_role: {
        type: DataTypes.ENUM(
          "STORE_MANAGER",
          "ORDER_MANAGER",
          "INVENTORY_MANAGER",
          "CASHIER",
          "READ_ONLY"
        ),
        allowNull: false,
        defaultValue: "CASHIER",
      },
      permissions: { type: DataTypes.JSON, allowNull: true },
      is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    },
    {
      tableName: "shop_staff",
      timestamps: true,
      underscored: true,
      indexes: [{ fields: ["shop_id", "is_active"] }],
    }
  );
};
