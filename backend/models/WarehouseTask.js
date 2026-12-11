const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const WarehouseTask = sequelize.define(
    "WarehouseTask",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      warehouse_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      task_type: {
        type: DataTypes.ENUM("RECEIVING", "PICKING", "PACKING", "DISPATCH", "INSPECTION", "STOCK_COUNT"),
        allowNull: false,
      },
      reference_type: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      reference_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      assigned_to_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      assigned_by_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("PENDING", "ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"),
        defaultValue: "PENDING",
      },
      notes: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      completed_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: "warehouse_tasks",
      timestamps: true,
      underscored: true,
      indexes: [
        { fields: ["warehouse_id"] },
        { fields: ["assigned_to_id"] },
        { fields: ["status"] },
      ],
    }
  );

  return WarehouseTask;
};
