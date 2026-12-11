const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const GoodsReceipt = sequelize.define(
    "GoodsReceipt",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      grn_number: {
        type: DataTypes.STRING(40),
        allowNull: false,
        unique: true,
      },
      warehouse_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      supplier_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      supplier_po_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      received_by_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("INSPECTED", "POSTED"),
        defaultValue: "POSTED",
      },
      notes: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      document_url: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      tableName: "goods_receipts",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["grn_number"] },
        { fields: ["warehouse_id"] },
      ],
    }
  );

  return GoodsReceipt;
};
