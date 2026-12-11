const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "JournalEntry",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      entry_number: { type: DataTypes.STRING(40), allowNull: false, unique: true },
      entry_date: { type: DataTypes.DATEONLY, allowNull: false },
      fiscal_period_id: { type: DataTypes.INTEGER, allowNull: true },
      reference_type: { type: DataTypes.STRING(50), allowNull: true },
      reference_id: { type: DataTypes.INTEGER, allowNull: true },
      description: { type: DataTypes.STRING(255), allowNull: false },
      total_debit_paise: { type: DataTypes.BIGINT, allowNull: false },
      total_credit_paise: { type: DataTypes.BIGINT, allowNull: false },
      status: { type: DataTypes.ENUM("POSTED", "REVERSED"), allowNull: false, defaultValue: "POSTED" },
      reversal_of_id: { type: DataTypes.INTEGER, allowNull: true },
      created_by_id: { type: DataTypes.INTEGER, allowNull: false },
      posted_by_id: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      tableName: "journal_entries",
      timestamps: true,
      underscored: true,
      indexes: [{ unique: true, fields: ["entry_number"] }, { fields: ["entry_date"] }],
    }
  );
};
