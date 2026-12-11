const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const StockMovement = sequelize.define(
    "StockMovement",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      balance_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      movement_type: {
        type: DataTypes.ENUM(
          "STOCK_IN",
          "STOCK_OUT",
          "RESERVED",
          "RELEASED",
          "DEDUCTED",
          "TRANSFER_OUT",
          "TRANSFER_IN",
          "DAMAGED",
          "RETURN_IN",
          "ADJUSTMENT"
        ),
        allowNull: false,
      },
      quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      physical_before: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      physical_after: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      reserved_before: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      reserved_after: {
        type: DataTypes.INTEGER,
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
      performed_by_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      notes: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      tableName: "stock_movements",
      timestamps: true,
      updatedAt: false, // Immutable ledger
      underscored: true,
      indexes: [
        { fields: ["balance_id"] },
        { fields: ["product_id"] },
        { fields: ["reference_type", "reference_id"] },
      ],
    }
  );

  return StockMovement;
};
