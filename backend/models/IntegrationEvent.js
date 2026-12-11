const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "IntegrationEvent",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      event_id: { type: DataTypes.STRING(80), allowNull: false, unique: true },
      event_name: { type: DataTypes.STRING(80), allowNull: false },
      idempotency_key: { type: DataTypes.STRING(120), allowNull: true, unique: true },
      correlation_id: { type: DataTypes.STRING(80), allowNull: true },
      source_portal: { type: DataTypes.STRING(40), allowNull: false },
      target_portal: { type: DataTypes.STRING(40), allowNull: false },
      payload: { type: DataTypes.JSON, allowNull: false },
      status: {
        type: DataTypes.ENUM("PENDING", "PROCESSED", "FAILED", "DEAD_LETTER"),
        allowNull: false,
        defaultValue: "PENDING",
      },
      retry_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      last_error: { type: DataTypes.TEXT, allowNull: true },
      processed_at: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: "integration_events",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["event_id"] },
        { unique: true, fields: ["idempotency_key"] },
        { fields: ["event_name", "status"] },
      ],
    }
  );
};
