const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const User = sequelize.define(
    "User",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      phone: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
      },
      password: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      role: {
        type: DataTypes.ENUM(
          "CUSTOMER",
          "SHOP_OWNER",
          "DELIVERY_PARTNER",
          "WAREHOUSE_STAFF",
          "WAREHOUSE_MANAGER",
          "FINANCE_ADMIN",
          "ADMIN"
        ),
        defaultValue: "CUSTOMER",
        allowNull: false,
      },
      soft_deleted_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      profile_image: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      is_verified: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      is_blocked: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
    },
    {
      tableName: "users",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["phone"] },
        { unique: true, fields: ["email"] },
        { fields: ["role"] },
      ],
    }
  );

  return User;
};
