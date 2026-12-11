const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const B2BCart = sequelize.define(
    "B2BCart",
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
      warehouse_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
    },
    {
      tableName: "b2b_carts",
      timestamps: true,
      underscored: true,
      indexes: [{ unique: true, fields: ["shop_id"] }],
    }
  );

  return B2BCart;
};
