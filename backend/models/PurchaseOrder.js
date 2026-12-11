const { DataTypes } = require("sequelize");

const B2B_PO_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "CONFIRMED",
  "PAYMENT_PENDING",
  "PAID",
  "PICKING",
  "PACKED",
  "READY_FOR_DISPATCH",
  "READY_FOR_PICKUP",
  "IN_TRANSIT",
  "DELIVERED",
  "COLLECTED",
  "COMPLETED",
  "PARTIALLY_FULFILLED",
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
];

module.exports = (sequelize) => {
  const PurchaseOrder = sequelize.define(
    "PurchaseOrder",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      po_number: {
        type: DataTypes.STRING(40),
        allowNull: false,
        unique: true,
      },
      order_type: {
        type: DataTypes.ENUM("B2B_WHOLESALE", "B2C_REPLENISHMENT"),
        allowNull: false,
        defaultValue: "B2B_WHOLESALE",
      },
      shop_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      created_by_user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      warehouse_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      delivery_mode: {
        type: DataTypes.ENUM("DELIVERY", "WAREHOUSE_PICKUP"),
        allowNull: false,
        defaultValue: "DELIVERY",
      },
      status: {
        type: DataTypes.ENUM(...B2B_PO_STATUSES),
        allowNull: false,
        defaultValue: "SUBMITTED",
      },
      subtotal: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      bulk_discount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.0,
      },
      tax_amount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.0,
      },
      shipping_charge: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.0,
      },
      credit_used: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.0,
      },
      paid_amount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.0,
      },
      total_amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      payment_method: {
        type: DataTypes.ENUM("COD", "RAZORPAY", "CREDIT", "BANK_TRANSFER"),
        defaultValue: "COD",
      },
      payment_status: {
        type: DataTypes.ENUM("PENDING", "PARTIAL", "PAID", "CREDIT_APPROVED", "REFUNDED"),
        defaultValue: "PENDING",
      },
      pickup_code: {
        type: DataTypes.STRING(12),
        allowNull: true,
      },
      receipt_confirmed_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "purchase_orders",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["po_number"] },
        { fields: ["shop_id"] },
        { fields: ["warehouse_id"] },
        { fields: ["status"] },
      ],
    }
  );

  return PurchaseOrder;
};
