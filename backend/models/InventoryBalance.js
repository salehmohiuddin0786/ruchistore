const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const InventoryBalance = sequelize.define(
    "InventoryBalance",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      variant_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      owner_type: {
        type: DataTypes.ENUM("WAREHOUSE", "SHOP"),
        allowNull: false,
      },
      owner_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      warehouse_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      shop_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      stock_source: {
        type: DataTypes.ENUM("WAREHOUSE", "SHOP_OWNED", "RUCHI_SUPPLIED"),
        allowNull: false,
      },
      physical_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      reserved_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      damaged_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      quarantined_qty: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      location_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      purchase_cost: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
      selling_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
      batch_number: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      expiry_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      low_stock_threshold: {
        type: DataTypes.INTEGER,
        defaultValue: 5,
      },
    },
    {
      tableName: "inventory_balances",
      timestamps: true,
      underscored: true,
      indexes: [
        { fields: ["product_id"] },
        { fields: ["shop_id", "stock_source"] },
        { fields: ["warehouse_id"] },
        { fields: ["owner_type", "owner_id", "stock_source"] },
      ],
    }
  );

  return InventoryBalance;
};
