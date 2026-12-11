const { toPaise, toRupees } = require("../utils/money");
const { AppError } = require("../middleware/error.middleware");

/**
 * Resolves the effective wholesale unit price (in paise) for a product & quantity.
 * Priority: Active non-expired ShopPricingOverride < matching PriceTier < base_wholesale_price
 */
const resolveWholesaleUnitPrice = ({ wholesalePrice, tiers = [], override = null, quantity }) => {
  const qty = parseInt(quantity, 10);
  if (!qty || qty <= 0) {
    throw new AppError("Quantity must be a positive integer", 400, "INVALID_QUANTITY");
  }

  const moq = parseInt(wholesalePrice?.moq || 1, 10);
  if (qty < moq) {
    throw new AppError(`Minimum order quantity (MOQ) is ${moq}`, 400, "MOQ_NOT_MET");
  }

  if (wholesalePrice?.max_qty && qty > parseInt(wholesalePrice.max_qty, 10)) {
    throw new AppError(`Maximum order quantity is ${wholesalePrice.max_qty}`, 400, "MAX_QTY_EXCEEDED");
  }

  let unitPaise = toPaise(wholesalePrice.base_wholesale_price);
  let appliedRule = "BASE_WHOLESALE";

  // Check matching quantity tier
  const matchingTiers = (tiers || [])
    .filter((t) => qty >= parseInt(t.min_qty, 10) && (!t.max_qty || qty <= parseInt(t.max_qty, 10)))
    .sort((a, b) => parseInt(b.min_qty, 10) - parseInt(a.min_qty, 10));

  if (matchingTiers.length > 0) {
    const tierPaise = toPaise(matchingTiers[0].unit_price);
    if (tierPaise > 0 && tierPaise < unitPaise) {
      unitPaise = tierPaise;
      appliedRule = "PRICE_TIER";
    }
  }

  // Check active shop-specific negotiated override
  if (override && override.is_active !== false) {
    const notExpired = !override.valid_until || new Date(override.valid_until) > new Date();
    if (notExpired) {
      const overridePaise = toPaise(override.negotiated_price);
      if (overridePaise > 0) {
        unitPaise = overridePaise;
        appliedRule = "SHOP_OVERRIDE";
      }
    }
  }

  return {
    unitPricePaise: unitPaise,
    unitPrice: toRupees(unitPaise),
    appliedRule,
    moq,
  };
};

/**
 * Computes complete server-authoritative B2B wholesale order pricing in integer paise.
 * @param {Array} lineItems - [{ productId, name, quantity, wholesalePrice, tiers, override, gstRate }]
 * @param {Object} options - { bulkDiscountPercent, shippingCharge, minOrderValue }
 */
const calculateWholesaleOrderPricing = (lineItems, options = {}) => {
  if (!Array.isArray(lineItems) || lineItems.length === 0) {
    throw new AppError("Purchase order must contain at least one item", 400, "EMPTY_PO");
  }

  let subtotalPaise = 0;
  let taxPaise = 0;
  const computedItems = [];

  for (const item of lineItems) {
    const qty = parseInt(item.quantity, 10);
    const resolved = resolveWholesaleUnitPrice({
      wholesalePrice: item.wholesalePrice,
      tiers: item.tiers || [],
      override: item.override || null,
      quantity: qty,
    });

    const lineSubtotalPaise = resolved.unitPricePaise * qty;
    const gstRate = Number(item.gstRate !== undefined ? item.gstRate : 5);
    const lineTaxPaise = Math.round((lineSubtotalPaise * gstRate) / 100);

    subtotalPaise += lineSubtotalPaise;
    taxPaise += lineTaxPaise;

    computedItems.push({
      productId: item.productId,
      name: item.name || "Wholesale Item",
      quantity: qty,
      unitPrice: resolved.unitPrice,
      unitPricePaise: resolved.unitPricePaise,
      appliedRule: resolved.appliedRule,
      gstRate,
      lineTax: toRupees(lineTaxPaise),
      lineSubtotal: toRupees(lineSubtotalPaise),
      lineTotal: toRupees(lineSubtotalPaise + lineTaxPaise),
    });
  }

  const minOrderValuePaise = toPaise(options.minOrderValue || 0);
  if (minOrderValuePaise > 0 && subtotalPaise < minOrderValuePaise) {
    throw new AppError(
      `Minimum wholesale order value is ₹${toRupees(minOrderValuePaise).toFixed(2)}`,
      400,
      "MOV_NOT_MET"
    );
  }

  const bulkDiscountPct = Math.max(0, Math.min(100, Number(options.bulkDiscountPercent || 0)));
  const bulkDiscountPaise = Math.round((subtotalPaise * bulkDiscountPct) / 100);

  // Proportionally reduce tax if bulk discount is applied
  const discountedTaxPaise =
    bulkDiscountPaise > 0 && subtotalPaise > 0
      ? Math.round((taxPaise * (subtotalPaise - bulkDiscountPaise)) / subtotalPaise)
      : taxPaise;

  const shippingPaise = toPaise(options.shippingCharge || 0);
  const totalAmountPaise = Math.max(0, subtotalPaise - bulkDiscountPaise + discountedTaxPaise + shippingPaise);

  return {
    items: computedItems,
    subtotal: toRupees(subtotalPaise),
    bulkDiscount: toRupees(bulkDiscountPaise),
    taxAmount: toRupees(discountedTaxPaise),
    shippingCharge: toRupees(shippingPaise),
    totalAmount: toRupees(totalAmountPaise),
    totalAmountPaise,
  };
};

module.exports = {
  resolveWholesaleUnitPrice,
  calculateWholesaleOrderPricing,
};
