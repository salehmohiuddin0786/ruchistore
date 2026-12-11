const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "StockTransfer",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      transfer_number: { type: DataTypes.STRING(40), allowNull: false, unique: true },
      warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
      shop_id: { type: DataTypes.INTEGER, allowNull: false },
      requested_by_id: { type: DataTypes.INTEGER, allowNull: false },
      approved_by_id: { type: DataTypes.INTEGER, allowNull: true },
      dispatched_by_id: { type: DataTypes.INTEGER, allowNull: true },
      delivery_partner_id: { type: DataTypes.INTEGER, allowNull: true },
      dispatch_reference: { type: DataTypes.STRING(40), allowNull: true },
      challan_number: { type: DataTypes.STRING(40), allowNull: true },
      receipt_reference: { type: DataTypes.STRING(40), allowNull: true },
      status: {
        type: DataTypes.ENUM(
          "PENDING",
          "APPROVED",
          "REJECTED",
          "PREPARING",
          "READY_FOR_DISPATCH",
          "DISPATCHED",
          "IN_TRANSIT",
          "ARRIVED",
          "DELIVERED",
          "PARTIALLY_DELIVERED",
          "FAILED_DELIVERY",
          "RETURNED"
        ),
        allowNull: false,
        defaultValue: "PENDING",
      },
      delivery_status: {
        type: DataTypes.ENUM(
          "UNASSIGNED",
          "ASSIGNED",
          "PICKED_UP",
          "IN_TRANSIT",
          "ARRIVED",
          "DELIVERED",
          "PARTIALLY_DELIVERED",
          "FAILED_DELIVERY",
          "RETURNED"
        ),
        allowNull: false,
        defaultValue: "UNASSIGNED",
      },
      stock_synced: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      rejection_reason: { type: DataTypes.STRING(255), allowNull: true },
      delivery_remarks: { type: DataTypes.STRING(255), allowNull: true },
      proof_of_delivery_url: { type: DataTypes.STRING(255), allowNull: true },
      recipient_name: { type: DataTypes.STRING(120), allowNull: true },
      notes: { type: DataTypes.TEXT, allowNull: true },
      dispatched_at: { type: DataTypes.DATE, allowNull: true },
      delivered_at: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: "stock_transfers",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["transfer_number"] },
        { fields: ["shop_id", "status"] },
        { fields: ["delivery_partner_id", "delivery_status"] },
      ],
    }
  );
};
