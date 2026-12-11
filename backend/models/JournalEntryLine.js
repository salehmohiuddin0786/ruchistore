const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "JournalEntryLine",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      journal_entry_id: { type: DataTypes.INTEGER, allowNull: false },
      coa_account_id: { type: DataTypes.INTEGER, allowNull: false },
      debit_paise: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      credit_paise: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      memo: { type: DataTypes.STRING(255), allowNull: true },
    },
    {
      tableName: "journal_entry_lines",
      timestamps: true,
      underscored: true,
      indexes: [{ fields: ["journal_entry_id"] }, { fields: ["coa_account_id"] }],
    }
  );
};
