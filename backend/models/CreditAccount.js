const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const CreditAccount = sequelize.define(
    "CreditAccount",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      shop_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true,
      },
      credit_limit: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      used_balance: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      payment_terms_days: {
        type: DataTypes.INTEGER,
        defaultValue: 15,
      },
      is_approved: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      approved_by_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
    },
    {
      tableName: "credit_accounts",
      timestamps: true,
      underscored: true,
      indexes: [{ unique: true, fields: ["shop_id"] }],
    }
  );

  return CreditAccount;
};
