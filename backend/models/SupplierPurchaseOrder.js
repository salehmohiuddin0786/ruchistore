const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const SupplierPurchaseOrder = sequelize.define(
    "SupplierPurchaseOrder",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      spo_number: {
        type: DataTypes.STRING(40),
        allowNull: false,
        unique: true,
      },
      supplier_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      warehouse_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      created_by_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("DRAFT", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"),
        defaultValue: "ORDERED",
      },
      total_amount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.0,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "supplier_purchase_orders",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["spo_number"] },
        { fields: ["supplier_id"] },
        { fields: ["warehouse_id"] },
      ],
    }
  );

  return SupplierPurchaseOrder;
};
