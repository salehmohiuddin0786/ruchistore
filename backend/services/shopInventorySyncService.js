const {
  Product,
  InventoryBalance,
  InventoryTransaction,
} = require("../models");
const { applyBalanceMovement } = require("./inventoryService");

/**
 * Credits a receiving shop's InventoryBalance (RUCHI_SUPPLIED) AND storefront Product.stock_quantity
 * inside an existing Sequelize transaction.
 */
async function creditShopInventoryFromWarehouseItems({
  shopId,
  items,
  referenceType,
  referenceId,
  referenceNumber,
  userId,
  transaction,
}) {
  for (const item of items) {
    const productId = Number(item.productId || item.product_id);
    const qty = Math.max(0, Math.floor(Number(item.qty || item.quantity || 0)));
    const damagedQty = Math.max(0, Math.floor(Number(item.damagedQty || item.damaged_qty || 0)));

    if (!productId || (qty <= 0 && damagedQty <= 0)) continue;

    const [shopBal] = await InventoryBalance.findOrCreate({
      where: {
        product_id: productId,
        owner_type: "SHOP",
        shop_id: shopId,
        stock_source: "RUCHI_SUPPLIED",
      },
      defaults: {
        product_id: productId,
        owner_type: "SHOP",
        owner_id: shopId,
        shop_id: shopId,
        stock_source: "RUCHI_SUPPLIED",
        physical_qty: 0,
        reserved_qty: 0,
        damaged_qty: 0,
        purchase_cost: item.unitCost ?? null,
        batch_number: item.batchNumber || null,
      },
      transaction,
    });

    if (qty > 0) {
      await applyBalanceMovement({
        balanceId: shopBal.id,
        movementType: "TRANSFER_IN",
        quantity: qty,
        referenceType,
        referenceId,
        performedById: userId,
        notes: `Auto stock receipt (${referenceNumber})`,
        transaction,
      });

      const whProd = await Product.findByPk(productId, { transaction });
      if (whProd) {
        let shopProd = await Product.findOne({
          where: {
            shop_id: shopId,
            ...(whProd.sku ? { sku: whProd.sku } : { name: whProd.name }),
          },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (shopProd) {
          const newQty = Number(shopProd.stock_quantity || 0) + qty;
          await shopProd.update({ stock_quantity: newQty, is_available: true }, { transaction });
          await InventoryTransaction.create(
            {
              product_id: shopProd.id,
              shop_id: shopId,
              type: "STOCK_IN",
              quantity: qty,
              balance_after: newQty,
              notes: `Warehouse delivery (${referenceNumber})`,
            },
            { transaction }
          );
        } else {
          const createdProd = await Product.create(
            {
              shop_id: shopId,
              category_id: whProd.category_id,
              name: whProd.name,
              slug: `${whProd.slug}-s${shopId}-${Math.floor(100 + Math.random() * 900)}`,
              description: whProd.description,
              image: whProd.image,
              sku: whProd.sku,
              price: whProd.price,
              discount_price: whProd.discount_price,
              unit: whProd.unit,
              unit_value: whProd.unit_value,
              stock_quantity: qty,
              low_stock_threshold: whProd.low_stock_threshold,
              is_available: true,
              is_b2c_enabled: true,
            },
            { transaction }
          );
          await InventoryTransaction.create(
            {
              product_id: createdProd.id,
              shop_id: shopId,
              type: "STOCK_IN",
              quantity: qty,
              balance_after: qty,
              notes: `Warehouse delivery (${referenceNumber})`,
            },
            { transaction }
          );
        }
      }
    }

    if (damagedQty > 0) {
      await shopBal.update(
        {
          physical_qty: Number(shopBal.physical_qty || 0) + damagedQty,
          damaged_qty: Number(shopBal.damaged_qty || 0) + damagedQty,
        },
        { transaction }
      );
    }
  }
}

module.exports = {
  creditShopInventoryFromWarehouseItems,
};
