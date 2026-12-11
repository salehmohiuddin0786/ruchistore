const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const WarehouseLocation = sequelize.define(
    "WarehouseLocation",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      warehouse_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      zone: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      rack: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      shelf: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      bin: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      location_code: {
        type: DataTypes.STRING(80),
        allowNull: false,
        unique: true,
      },
      capacity: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },
    },
    {
      tableName: "warehouse_locations",
      timestamps: true,
      underscored: true,
      indexes: [
        { unique: true, fields: ["location_code"] },
        { fields: ["warehouse_id"] },
      ],
    }
  );

  return WarehouseLocation;
};
