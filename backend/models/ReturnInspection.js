const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const ReturnInspection = sequelize.define(
    "ReturnInspection",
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
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      balance_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      returned_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      reason: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      condition: {
        type: DataTypes.STRING(60),
        allowNull: true,
      },
      outcome: {
        type: DataTypes.ENUM("RESELLABLE", "DAMAGED", "EXPIRED", "QUARANTINED", "INSPECTION_REQUIRED"),
        defaultValue: "INSPECTION_REQUIRED",
      },
      inspector_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      inspection_notes: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      inspected_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      writeoff_approved_by_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
    },
    {
      tableName: "return_inspections",
      timestamps: true,
      underscored: true,
      indexes: [
        { fields: ["purchase_order_id"] },
        { fields: ["outcome"] },
      ],
    }
  );

  return ReturnInspection;
};
