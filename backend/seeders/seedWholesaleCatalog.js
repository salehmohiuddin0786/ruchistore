const {
  Product,
  Warehouse,
  WarehouseLocation,
  WholesalePrice,
  PriceTier,
  InventoryBalance,
  StockMovement,
} = require("../models");
const { sequelize } = require("../config/db");

async function seedWholesaleCatalog() {
  await sequelize.authenticate();

  const [centralWh] = await Warehouse.findOrCreate({
    where: { code: "RUCHI-CENTRAL-WH-01" },
    defaults: {
      name: "Ruchi Store Central Warehouse",
      code: "RUCHI-CENTRAL-WH-01",
      address: "Plot 10, IDA Uppal Logistics Hub",
      city: "Hyderabad",
      state: "Telangana",
      pincode: "500039",
      is_active: true,
    },
  });

  const defaultLoc = await WarehouseLocation.findOne({ where: { warehouse_id: centralWh.id } });

  // Prefer products that already have real images, up to 30 SKUs
  const products = await Product.findAll({
    where: { is_available: true },
    order: [
      [sequelize.literal("CASE WHEN image IS NOT NULL AND image != '' THEN 0 ELSE 1 END"), "ASC"],
      ["id", "ASC"],
    ],
    limit: 30,
  });

  let enabledCount = 0;
  for (const prod of products) {
    const retailPrice = Number(prod.discount_price || prod.price || 50);
    const baseWholesale = Math.max(10, Math.round(retailPrice * 0.82 * 100) / 100);
    const tier1Price = Math.max(8, Math.round(retailPrice * 0.78 * 100) / 100);
    const tier2Price = Math.max(7, Math.round(retailPrice * 0.74 * 100) / 100);

    if (!prod.is_b2b_enabled) {
      await prod.update({ is_b2b_enabled: true, moq: 5 });
    }

    const [wp, wpCreated] = await WholesalePrice.findOrCreate({
      where: { product_id: prod.id },
      defaults: {
        base_wholesale_price: baseWholesale,
        moq: 5,
        is_active: true,
      },
    });

    if (wpCreated) {
      await PriceTier.bulkCreate([
        { wholesale_price_id: wp.id, min_qty: 10, max_qty: 24, unit_price: tier1Price, discount_percent: 5 },
        { wholesale_price_id: wp.id, min_qty: 25, max_qty: null, unit_price: tier2Price, discount_percent: 10 },
      ]);
    }

    const [bal, balCreated] = await InventoryBalance.findOrCreate({
      where: {
        product_id: prod.id,
        owner_type: "WAREHOUSE",
        owner_id: centralWh.id,
        warehouse_id: centralWh.id,
        stock_source: "WAREHOUSE",
      },
      defaults: {
        location_id: defaultLoc?.id || null,
        physical_qty: 250,
        reserved_qty: 0,
        damaged_qty: 0,
        quarantined_qty: 0,
        purchase_cost: tier2Price,
        low_stock_threshold: 20,
      },
    });

    if (balCreated) {
      await StockMovement.create({
        balance_id: bal.id,
        product_id: prod.id,
        movement_type: "STOCK_IN",
        quantity: 250,
        physical_before: 0,
        physical_after: 250,
        reserved_before: 0,
        reserved_after: 0,
        reference_type: "WHOLESALE_SEED",
        notes: "Initial Central Warehouse wholesale stock seed",
      });
    }
    enabledCount++;
  }

  console.log(`✅ Seeded ${enabledCount} B2B wholesale products with pricing tiers and Central Warehouse stock.`);
  process.exit(0);
}

seedWholesaleCatalog().catch((err) => {
  console.error("❌ Wholesale seed error:", err);
  process.exit(1);
});
