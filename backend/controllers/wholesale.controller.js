const { Op } = require("sequelize");
const {
  Product,
  Category,
  WholesalePrice,
  PriceTier,
  ShopPricingOverride,
  InventoryBalance,
  B2BCart,
  B2BCartItem,
  Shop,
} = require("../models");
const { AppError, asyncHandler } = require("../middleware/error.middleware");
const { getAvailableQty } = require("../services/inventoryService");
const { resolveWholesaleUnitPrice, calculateWholesaleOrderPricing } = require("../services/wholesalePricingService");

const getOwnedShop = async (userId) => {
  const shop = await Shop.findOne({ where: { owner_id: userId } });
  if (!shop) {
    throw new AppError("No shop profile associated with this account", 404, "SHOP_NOT_FOUND");
  }
  return shop;
};

/**
 * GET /api/wholesale/products
 * Strictly SHOP_OWNER / ADMIN only (CUSTOMER gets 403)
 */
const getWholesaleProducts = asyncHandler(async (req, res) => {
  const { search = "", categoryId, minPrice, maxPrice, inStockOnly, sort = "name_asc" } = req.query;
  const shop = req.user.role === "SHOP_OWNER" ? await getOwnedShop(req.user.id) : null;

  const where = { is_b2b_enabled: true };
  if (categoryId) where.category_id = categoryId;
  if (search) {
    where[Op.or] = [
      { name: { [Op.like]: `%${search}%` } },
      { sku: { [Op.like]: `%${search}%` } },
      { description: { [Op.like]: `%${search}%` } },
    ];
  }

  const products = await Product.findAll({
    where,
    include: [
      { model: Category, as: "category", attributes: ["id", "name", "slug", "image"] },
      {
        model: WholesalePrice,
        as: "wholesalePrice",
        where: { is_active: true },
        include: [{ model: PriceTier, as: "tiers" }],
      },
      {
        model: InventoryBalance,
        as: "inventoryBalances",
        where: { owner_type: "WAREHOUSE" },
        required: false,
      },
    ],
    order: [["name", "ASC"]],
  });

  const overrides = shop
    ? await ShopPricingOverride.findAll({ where: { shop_id: shop.id, is_active: true } })
    : [];
  const overrideMap = new Map(overrides.map((o) => [o.product_id, o]));

  let formatted = products.map((p) => {
    const plain = p.toJSON();
    const warehouseStock = (plain.inventoryBalances || []).reduce((sum, b) => sum + getAvailableQty(b), 0);
    const override = overrideMap.get(plain.id) || null;
    const wp = plain.wholesalePrice;
    const resolvedMin = wp
      ? resolveWholesaleUnitPrice({
          wholesalePrice: wp,
          tiers: wp.tiers || [],
          override,
          quantity: wp.moq || 1,
        })
      : null;

    return {
      id: plain.id,
      name: plain.name,
      description: plain.description,
      sku: plain.sku,
      image: plain.image,
      unit: plain.unit,
      unit_value: plain.unit_value,
      gst_rate: Number(plain.gst_rate || 5),
      category: plain.category,
      moq: wp?.moq || plain.moq || 1,
      base_wholesale_price: wp ? Number(wp.base_wholesale_price) : null,
      effective_unit_price: resolvedMin?.unitPrice ?? null,
      applied_rule: resolvedMin?.appliedRule ?? null,
      tiers: (wp?.tiers || []).sort((a, b) => a.min_qty - b.min_qty),
      warehouse_available_qty: warehouseStock,
    };
  });

  if (inStockOnly === "true") {
    formatted = formatted.filter((p) => p.warehouse_available_qty > 0);
  }
  if (minPrice !== undefined && minPrice !== "") {
    const minP = parseFloat(minPrice);
    if (!isNaN(minP)) formatted = formatted.filter((p) => (p.effective_unit_price ?? 0) >= minP);
  }
  if (maxPrice !== undefined && maxPrice !== "") {
    const maxP = parseFloat(maxPrice);
    if (!isNaN(maxP)) formatted = formatted.filter((p) => (p.effective_unit_price ?? 0) <= maxP);
  }

  if (sort === "price_asc") {
    formatted.sort((a, b) => (a.effective_unit_price ?? 0) - (b.effective_unit_price ?? 0));
  } else if (sort === "price_desc") {
    formatted.sort((a, b) => (b.effective_unit_price ?? 0) - (a.effective_unit_price ?? 0));
  } else {
    formatted.sort((a, b) => a.name.localeCompare(b.name));
  }

  res.json({ success: true, data: { products: formatted } });
});

/**
 * GET /api/wholesale/products/:id
 */
const getWholesaleProductById = asyncHandler(async (req, res) => {
  const shop = req.user.role === "SHOP_OWNER" ? await getOwnedShop(req.user.id) : null;
  const p = await Product.findOne({
    where: { id: req.params.id, is_b2b_enabled: true },
    include: [
      { model: Category, as: "category", attributes: ["id", "name", "slug", "image"] },
      {
        model: WholesalePrice,
        as: "wholesalePrice",
        where: { is_active: true },
        include: [{ model: PriceTier, as: "tiers" }],
      },
      {
        model: InventoryBalance,
        as: "inventoryBalances",
        where: { owner_type: "WAREHOUSE" },
        required: false,
      },
    ],
  });
  if (!p) throw new AppError("Wholesale product not found", 404, "PRODUCT_NOT_FOUND");

  const plain = p.toJSON();
  const warehouseStock = (plain.inventoryBalances || []).reduce((sum, b) => sum + getAvailableQty(b), 0);
  const override = shop
    ? await ShopPricingOverride.findOne({ where: { shop_id: shop.id, product_id: plain.id, is_active: true } })
    : null;
  const wp = plain.wholesalePrice;
  const resolvedMin = resolveWholesaleUnitPrice({
    wholesalePrice: wp,
    tiers: wp.tiers || [],
    override,
    quantity: wp.moq || 1,
  });

  res.json({
    success: true,
    data: {
      product: {
        id: plain.id,
        name: plain.name,
        description: plain.description,
        sku: plain.sku,
        image: plain.image,
        unit: plain.unit,
        unit_value: plain.unit_value,
        gst_rate: Number(plain.gst_rate || 5),
        category: plain.category,
        moq: wp?.moq || plain.moq || 1,
        base_wholesale_price: Number(wp.base_wholesale_price),
        effective_unit_price: resolvedMin.unitPrice,
        applied_rule: resolvedMin.appliedRule,
        tiers: (wp?.tiers || []).sort((a, b) => a.min_qty - b.min_qty),
        warehouse_available_qty: warehouseStock,
      },
    },
  });
});

/**
 * GET /api/wholesale/cart
 */
const getWholesaleCart = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const [cart] = await B2BCart.findOrCreate({ where: { shop_id: shop.id } });

  const items = await B2BCartItem.findAll({
    where: { cart_id: cart.id },
    include: [
      {
        model: Product,
        as: "product",
        include: [
          { model: Category, as: "category", attributes: ["id", "name", "image"] },
          {
            model: WholesalePrice,
            as: "wholesalePrice",
            include: [{ model: PriceTier, as: "tiers" }],
          },
        ],
      },
    ],
  });

  const overrides = await ShopPricingOverride.findAll({ where: { shop_id: shop.id, is_active: true } });
  const overrideMap = new Map(overrides.map((o) => [o.product_id, o]));

  const pricingInput = items
    .filter((i) => i.product?.wholesalePrice)
    .map((i) => ({
      productId: i.product_id,
      name: i.product.name,
      quantity: i.quantity,
      wholesalePrice: i.product.wholesalePrice,
      tiers: i.product.wholesalePrice.tiers || [],
      override: overrideMap.get(i.product_id) || null,
      gstRate: Number(i.product.gst_rate || 5),
    }));

  const summary = pricingInput.length > 0 ? calculateWholesaleOrderPricing(pricingInput) : null;

  res.json({
    success: true,
    data: {
      cartId: cart.id,
      items: items.map((i) => i.toJSON()),
      summary,
    },
  });
});

/**
 * POST /api/wholesale/cart/items
 */
const addToWholesaleCart = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const { productId, quantity } = req.body;
  const qty = parseInt(quantity, 10);
  if (!productId || !qty || qty <= 0) {
    throw new AppError("Valid productId and positive quantity are required", 400, "INVALID_INPUT");
  }

  const product = await Product.findByPk(productId, {
    include: [{ model: WholesalePrice, as: "wholesalePrice", where: { is_active: true } }],
  });
  if (!product || !product.is_b2b_enabled) {
    throw new AppError("Wholesale product not found or unavailable", 404, "PRODUCT_NOT_FOUND");
  }

  const moq = product.wholesalePrice?.moq || product.moq || 1;
  if (qty < moq) {
    throw new AppError(`Minimum order quantity for ${product.name} is ${moq}`, 400, "MOQ_NOT_MET");
  }

  const [cart] = await B2BCart.findOrCreate({ where: { shop_id: shop.id } });
  const [item, created] = await B2BCartItem.findOrCreate({
    where: { cart_id: cart.id, product_id: product.id },
    defaults: { quantity: qty },
  });
  if (!created) {
    await item.update({ quantity: qty });
  }

  res.status(201).json({ success: true, message: "Added to wholesale cart", data: { item } });
});

/**
 * PATCH /api/wholesale/cart/items/:id
 */
const updateWholesaleCartItem = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const qty = parseInt(req.body?.quantity, 10);
  if (!qty || qty <= 0) {
    throw new AppError("Quantity must be a positive integer", 400, "INVALID_QUANTITY");
  }

  const cart = await B2BCart.findOne({ where: { shop_id: shop.id } });
  if (!cart) throw new AppError("Wholesale cart not found", 404, "CART_NOT_FOUND");

  const item = await B2BCartItem.findOne({
    where: { id: req.params.id, cart_id: cart.id },
    include: [
      {
        model: Product,
        as: "product",
        include: [
          { model: WholesalePrice, as: "wholesalePrice" },
          { model: InventoryBalance, as: "inventoryBalances", where: { owner_type: "WAREHOUSE" }, required: false },
        ],
      },
    ],
  });
  if (!item) throw new AppError("Cart item not found", 404, "ITEM_NOT_FOUND");

  const moq = item.product?.wholesalePrice?.moq || item.product?.moq || 1;
  if (qty < moq) {
    throw new AppError(`Minimum order quantity for ${item.product?.name} is ${moq}`, 400, "MOQ_NOT_MET");
  }

  const whBalances = item.product?.inventoryBalances || [];
  if (whBalances.length > 0) {
    const avail = whBalances.reduce((sum, b) => sum + getAvailableQty(b), 0);
    if (qty > avail) {
      throw new AppError(`Only ${avail} units available in central warehouse`, 400, "OUT_OF_STOCK");
    }
  }

  await item.update({ quantity: qty });
  res.json({ success: true, message: "Cart quantity updated", data: { item } });
});

/**
 * DELETE /api/wholesale/cart/items/:id
 */
const removeWholesaleCartItem = asyncHandler(async (req, res) => {
  const shop = await getOwnedShop(req.user.id);
  const cart = await B2BCart.findOne({ where: { shop_id: shop.id } });
  if (!cart) throw new AppError("Wholesale cart not found", 404, "CART_NOT_FOUND");

  const deleted = await B2BCartItem.destroy({
    where: { id: req.params.id, cart_id: cart.id },
  });
  if (!deleted) throw new AppError("Cart item not found", 404, "ITEM_NOT_FOUND");

  res.json({ success: true, message: "Removed from wholesale cart" });
});

module.exports = {
  getWholesaleProducts,
  getWholesaleProductById,
  getWholesaleCart,
  addToWholesaleCart,
  updateWholesaleCartItem,
  removeWholesaleCartItem,
};
