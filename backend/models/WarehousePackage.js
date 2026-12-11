const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const WarehousePackage = sequelize.define(
    "WarehousePackage",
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
      package_code: {
        type: DataTypes.STRING(60),
        allowNull: false,
        unique: true,
      },
      packed_by_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      weight_kg: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: true,
      },
      item_count: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      status: {
        type: DataTypes.ENUM("PACKING", "PACKED", "DISPATCHED", "COLLECTED"),
        defaultValue: "PACKED",
      },
      notes: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      packed_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: "warehouse_packages",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["package_code"] },
        { fields: ["purchase_order_id"] },
      ],
    }
  );

  return WarehousePackage;
};
