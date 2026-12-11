const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const AuditLog = sequelize.define(
    "AuditLog",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      actor_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      role: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      action: {
        type: DataTypes.STRING(80),
        allowNull: false,
      },
      entity_type: {
        type: DataTypes.STRING(60),
        allowNull: false,
      },
      entity_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      before_json: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      after_json: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      ip_address: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
    },
    {
      tableName: "audit_logs",
      timestamps: true,
      updatedAt: false,
      underscored: true,
      indexes: [
        { fields: ["actor_id"] },
        { fields: ["entity_type", "entity_id"] },
      ],
    }
  );

  return AuditLog;
};
