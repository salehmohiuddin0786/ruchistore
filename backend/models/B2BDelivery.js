const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const B2BDelivery = sequelize.define(
    "B2BDelivery",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      purchase_order_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true,
      },
      warehouse_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      driver_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      driver_phone: {
        type: DataTypes.STRING(20),
        allowNull: true,
      },
      vehicle_number: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("PACKED", "DISPATCHED", "IN_TRANSIT", "DELIVERED"),
        defaultValue: "DISPATCHED",
      },
      dispatched_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      delivered_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      notes: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      tableName: "b2b_deliveries",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["purchase_order_id"] },
        { fields: ["status"] },
      ],
    }
  );

  return B2BDelivery;
};
