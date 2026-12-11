const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Invoice = sequelize.define(
    "Invoice",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      invoice_number: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
      },
      invoice_type: {
        type: DataTypes.ENUM("B2C", "B2B", "CREDIT_NOTE"),
        allowNull: false,
      },
      order_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      purchase_order_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      shop_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      subtotal: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      discount_amount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.0,
      },
      tax_amount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.0,
      },
      shipping_amount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.0,
      },
      total_amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM("ISSUED", "PAID", "CANCELLED"),
        defaultValue: "ISSUED",
      },
      issued_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: "invoices",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["invoice_number"] },
        { fields: ["order_id"] },
        { fields: ["purchase_order_id"] },
        { fields: ["shop_id"] },
      ],
    }
  );

  return Invoice;
};
