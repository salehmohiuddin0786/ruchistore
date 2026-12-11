const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const CreditTransaction = sequelize.define(
    "CreditTransaction",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      credit_account_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      purchase_order_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      type: {
        type: DataTypes.ENUM("DEBIT", "REPAYMENT", "CREDIT_NOTE", "LIMIT_ADJUST"),
        allowNull: false,
      },
      amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      balance_after: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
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
      tableName: "credit_transactions",
      timestamps: true,
      updatedAt: false,
      underscored: true,
      indexes: [{ fields: ["credit_account_id"] }],
    }
  );

  return CreditTransaction;
};
