const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "FinanceTransaction",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      tx_number: { type: DataTypes.STRING(40), allowNull: false, unique: true },
      tx_date: { type: DataTypes.DATEONLY, allowNull: false },
      tx_type: {
        type: DataTypes.ENUM(
          "INCOME",
          "EXPENSE",
          "CUSTOMER_PAYMENT",
          "SUPPLIER_PAYMENT",
          "ACCOUNT_TRANSFER",
          "REFUND",
          "SALES_RETURN",
          "PURCHASE_RETURN",
          "ADJUSTMENT",
          "OPENING_BALANCE"
        ),
        allowNull: false,
      },
      category: { type: DataTypes.STRING(80), allowNull: false },
      reference_number: { type: DataTypes.STRING(80), allowNull: true },
      description: { type: DataTypes.TEXT, allowNull: true },
      amount_paise: { type: DataTypes.BIGINT, allowNull: false },
      paid_amount_paise: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      tax_amount_paise: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      cgst_paise: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      sgst_paise: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      igst_paise: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      hsn_sac: { type: DataTypes.STRING(20), allowNull: true },
      payment_method: {
        type: DataTypes.ENUM("CASH", "BANK_TRANSFER", "UPI", "CARD", "GATEWAY", "CREDIT"),
        allowNull: false,
        defaultValue: "CASH",
      },
      source_account_id: { type: DataTypes.INTEGER, allowNull: true },
      destination_account_id: { type: DataTypes.INTEGER, allowNull: true },
      party_type: {
        type: DataTypes.ENUM("CUSTOMER", "SHOP", "SUPPLIER", "VENDOR", "INTERNAL"),
        allowNull: false,
        defaultValue: "INTERNAL",
      },
      party_id: { type: DataTypes.INTEGER, allowNull: true },
      party_name: { type: DataTypes.STRING(150), allowNull: true },
      order_ref_type: { type: DataTypes.STRING(40), allowNull: true },
      order_ref_id: { type: DataTypes.INTEGER, allowNull: true },
      due_date: { type: DataTypes.DATEONLY, allowNull: true },
      is_recurring: { type: DataTypes.BOOLEAN, defaultValue: false },
      recurring_interval: { type: DataTypes.STRING(20), allowNull: true },
      status: {
        type: DataTypes.ENUM(
          "DRAFT",
          "PENDING_APPROVAL",
          "APPROVED",
          "PARTIALLY_PAID",
          "POSTED",
          "REJECTED",
          "REVERSED",
          "CANCELLED"
        ),
        allowNull: false,
        defaultValue: "DRAFT",
      },
      created_by_id: { type: DataTypes.INTEGER, allowNull: false },
      approved_by_id: { type: DataTypes.INTEGER, allowNull: true },
      posted_by_id: { type: DataTypes.INTEGER, allowNull: true },
      reversed_by_id: { type: DataTypes.INTEGER, allowNull: true },
      reversal_of_id: { type: DataTypes.INTEGER, allowNull: true },
      rejection_reason: { type: DataTypes.STRING(255), allowNull: true },
      idempotency_key: { type: DataTypes.STRING(120), allowNull: true, unique: true },
    },
    {
      tableName: "finance_transactions",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["tx_number"] },
        { unique: true, fields: ["idempotency_key"] },
        { fields: ["tx_type", "status"] },
        { fields: ["tx_date"] },
        { fields: ["party_type", "party_id"] },
      ],
    }
  );
};
