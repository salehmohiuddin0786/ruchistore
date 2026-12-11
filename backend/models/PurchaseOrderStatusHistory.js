const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const PurchaseOrderStatusHistory = sequelize.define(
    "PurchaseOrderStatusHistory",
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
      status: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      changed_by_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      role: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      note: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      tableName: "purchase_order_status_histories",
      timestamps: true,
      updatedAt: false,
      underscored: true,
      indexes: [{ fields: ["purchase_order_id"] }],
    }
  );

  return PurchaseOrderStatusHistory;
};
