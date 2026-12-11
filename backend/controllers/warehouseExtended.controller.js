const path = require("path");
const { Op } = require("sequelize");
const XLSX = require("xlsx");
const {
  Warehouse,
  WarehouseLocation,
  InventoryBalance,
  StockMovement,
  StockAdjustmentRequest,
  WarehouseTask,
  Product,
  Category,
  WholesalePrice,
  PurchaseOrder,
  PurchaseOrderItem,
  Supplier,
  SupplierPurchaseOrder,
  User,
  AuditLog,
  Notification,
} = require("../models");
const { sequelize } = require("../config/db");
const { AppError, asyncHandler } = require("../middleware/error.middleware");
const { getAvailableQty, applyBalanceMovement } = require("../services/inventoryService");
const { logAudit } = require("../services/auditService");

const getCentralWarehouse = async (transaction = null) => {
  const [wh] = await Warehouse.findOrCreate({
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
    ...(transaction ? { transaction } : {}),
  });
  return wh;
};

const computeProfitMetrics = (sellingPrice, unitCost) => {
  const sell = Number(sellingPrice || 0);
  const cost = Number(unitCost || 0);
  const grossProfitPerUnit = Number((sell - cost).toFixed(2));
  const grossProfitMargin = sell > 0 ? Number(((grossProfitPerUnit / sell) * 100).toFixed(2)) : 0;
  return { grossProfitPerUnit, grossProfitMargin };
};

const slugify = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || `prod-${Date.now()}`;

/**
 * GET /api/warehouse/dashboard-analytics
 * Real DB-backed KPIs & chart series with optional date range
 */
const getEnhancedDashboard = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const { from, to } = req.query;
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const thirtyDaysLater = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const poDateWhere = {};
  if (from || to) {
    poDateWhere.created_at = {};
    if (from) poDateWhere.created_at[Op.gte] = new Date(`${from}T00:00:00.000Z`);
    if (to) poDateWhere.created_at[Op.lte] = new Date(`${to}T23:59:59.999Z`);
  }

  const [
    allProducts,
    warehouseBalances,
    allPOs,
    pendingSpoCount,
    pendingApprovalsCount,
    recentMovements,
  ] = await Promise.all([
    Product.findAll({
      include: [
        { model: Category, as: "category", attributes: ["id", "name", "slug"] },
        { model: WholesalePrice, as: "wholesalePrice", required: false },
      ],
    }),
    InventoryBalance.findAll({
      where: { owner_type: "WAREHOUSE", warehouse_id: centralWh.id },
      include: [{ model: WarehouseLocation, as: "location", attributes: ["id", "location_code"] }],
    }),
    PurchaseOrder.findAll({
      where: poDateWhere,
      include: [{ model: PurchaseOrderItem, as: "items" }],
      order: [["created_at", "ASC"]],
    }),
    SupplierPurchaseOrder.count({ where: { status: { [Op.in]: ["ORDERED", "PARTIALLY_RECEIVED"] } } }),
    StockAdjustmentRequest.count({ where: { status: "PENDING" } }),
    StockMovement.findAll({
      include: [
        { model: InventoryBalance, as: "balance", where: { owner_type: "WAREHOUSE" }, attributes: ["id"] },
        { model: Product, as: "product", attributes: ["id", "name", "sku"] },
      ],
      order: [["created_at", "DESC"]],
      limit: 10,
    }),
  ]);

  const balanceByProduct = new Map();
  for (const b of warehouseBalances) {
    const pid = b.product_id;
    const prev = balanceByProduct.get(pid) || [];
    prev.push(b);
    balanceByProduct.set(pid, prev);
  }

  let totalInventoryQty = 0;
  let totalStockValuation = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let damagedQty = 0;
  let expiringCount = 0;
  const lowStockProducts = [];
  const categoryMap = new Map();
  const productCostMap = new Map();

  for (const p of allProducts) {
    const balances = balanceByProduct.get(p.id) || [];
    let physical = 0;
    let reserved = 0;
    let damaged = 0;
    let available = 0;
    let cost = Number(p.cost_price || 0);

    for (const b of balances) {
      physical += Number(b.physical_qty || 0);
      reserved += Number(b.reserved_qty || 0);
      damaged += Number(b.damaged_qty || 0);
      available += getAvailableQty(b);
      if (b.purchase_cost !== null && b.purchase_cost !== undefined) {
        cost = Number(b.purchase_cost);
      }
      if (b.expiry_date && String(b.expiry_date) <= thirtyDaysLater) {
        expiringCount++;
      }
    }

    if (balances.length === 0) {
      physical = Number(p.stock_quantity || 0);
      reserved = Number(p.reserved_quantity || 0);
      available = Math.max(0, physical - reserved);
    }

    productCostMap.set(p.id, cost);
    const threshold = Number(p.low_stock_threshold || 5);
    const valuation = Number((physical * cost).toFixed(2));

    totalInventoryQty += physical;
    totalStockValuation += valuation;
    damagedQty += damaged;

    if (available <= 0) {
      outOfStockCount++;
    }
    if (available <= threshold) {
      lowStockCount++;
      if (lowStockProducts.length < 10) {
        lowStockProducts.push({
          productId: p.id,
          name: p.name,
          sku: p.sku,
          image: p.image,
          availableQty: available,
          threshold,
        });
      }
    }

    const catName = p.category?.name || "Uncategorized";
    const catAgg = categoryMap.get(catName) || { category: catName, stockQty: 0, valuation: 0, productCount: 0 };
    catAgg.stockQty += physical;
    catAgg.valuation = Number((catAgg.valuation + valuation).toFixed(2));
    catAgg.productCount += 1;
    categoryMap.set(catName, catAgg);
  }

  let todaysOrders = 0;
  let pendingOrders = 0;
  let processingOrders = 0;
  let todaysWholesaleSales = 0;
  let estimatedGrossProfit = 0;

  const dailyMap = new Map();
  const monthlyMap = new Map();
  const productSalesMap = new Map();

  for (const po of allPOs) {
    const rawDate = po.createdAt || po.created_at || new Date();
    const parsedDate = new Date(rawDate);
    const createdStr = isNaN(parsedDate.getTime()) ? todayStr : parsedDate.toISOString().slice(0, 10);
    const monthStr = createdStr.slice(0, 7);
    const totalAmt = Number(po.total_amount || 0);
    const isCancelled = ["CANCELLED", "REJECTED"].includes(po.status);

    if (createdStr === todayStr) {
      todaysOrders++;
      if (!isCancelled) todaysWholesaleSales += totalAmt;
    }
    if (["SUBMITTED", "UNDER_REVIEW", "PAYMENT_PENDING"].includes(po.status)) pendingOrders++;
    if (["CONFIRMED", "PAID", "PICKING", "PACKED", "PARTIALLY_FULFILLED", "READY_FOR_DISPATCH", "READY_FOR_PICKUP"].includes(po.status)) {
      processingOrders++;
    }

    if (!isCancelled) {
      const dEntry = dailyMap.get(createdStr) || { date: createdStr, orders: 0, sales: 0 };
      dEntry.orders += 1;
      dEntry.sales = Number((dEntry.sales + totalAmt).toFixed(2));
      dailyMap.set(createdStr, dEntry);

      const mEntry = monthlyMap.get(monthStr) || { month: monthStr, orders: 0, sales: 0 };
      mEntry.orders += 1;
      mEntry.sales = Number((mEntry.sales + totalAmt).toFixed(2));
      monthlyMap.set(monthStr, mEntry);

      for (const item of po.items || []) {
        const qty = Number(item.quantity || 0);
        const sell = Number(item.unit_price || 0);
        const lineTotal = Number(item.line_total || qty * sell);
        const unitCost = productCostMap.get(item.product_id) ?? sell * 0.8;
        estimatedGrossProfit += (sell - unitCost) * qty;

        const ps = productSalesMap.get(item.product_id) || {
          productId: item.product_id,
          name: item.product_name,
          sku: item.sku,
          qtySold: 0,
          revenue: 0,
        };
        ps.qtySold += qty;
        ps.revenue = Number((ps.revenue + lineTotal).toFixed(2));
        productSalesMap.set(item.product_id, ps);
      }
    }
  }

  const dailyOrderTrends = Array.from(dailyMap.values()).slice(-14);
  const monthlySales = Array.from(monthlyMap.values()).slice(-6);
  const categoryStock = Array.from(categoryMap.values()).sort((a, b) => b.valuation - a.valuation).slice(0, 8);
  const bestSellingProducts = Array.from(productSalesMap.values()).sort((a, b) => b.qtySold - a.qtySold).slice(0, 8);

  res.json({
    success: true,
    data: {
      kpis: {
        totalProducts: allProducts.length,
        activeProducts: allProducts.filter((p) => p.is_available).length,
        totalInventoryQty,
        totalStockValuation: Number(totalStockValuation.toFixed(2)),
        todaysOrders,
        pendingOrders,
        processingOrders,
        lowStockCount,
        outOfStockCount,
        todaysWholesaleSales: Number(todaysWholesaleSales.toFixed(2)),
        estimatedGrossProfit: Number(estimatedGrossProfit.toFixed(2)),
        pendingReceivingCount: pendingSpoCount,
        pendingApprovalsCount,
        damagedQty,
        expiringCount,
      },
      charts: {
        dailyOrderTrends,
        monthlySales,
        categoryStock,
        bestSellingProducts,
        lowStockProducts,
      },
      recentMovements,
    },
  });
});

/**
 * GET /api/warehouse/products
 */
const getWarehouseProducts = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const { search = "", categoryId, status, stockStatus, sort = "name_asc", page = 1, limit = 25 } = req.query;

  const where = {};
  if (categoryId) where.category_id = Number(categoryId);
  if (status === "active") where.is_available = true;
  if (status === "inactive") where.is_available = false;
  if (search) {
    where[Op.or] = [
      { name: { [Op.like]: `%${search}%` } },
      { sku: { [Op.like]: `%${search}%` } },
      { barcode: { [Op.like]: `%${search}%` } },
    ];
  }

  const products = await Product.findAll({
    where,
    include: [
      { model: Category, as: "category", attributes: ["id", "name", "slug"] },
      { model: WholesalePrice, as: "wholesalePrice", required: false },
      {
        model: InventoryBalance,
        as: "inventoryBalances",
        where: { owner_type: "WAREHOUSE", warehouse_id: centralWh.id },
        required: false,
        include: [{ model: WarehouseLocation, as: "location", attributes: ["id", "location_code"] }],
      },
    ],
  });

  let rows = products.map((p) => {
    const plain = p.toJSON();
    const balances = plain.inventoryBalances || [];
    const primaryBal = balances[0] || null;
    const physicalQty = balances.length
      ? balances.reduce((s, b) => s + Number(b.physical_qty || 0), 0)
      : Number(plain.stock_quantity || 0);
    const reservedQty = balances.length
      ? balances.reduce((s, b) => s + Number(b.reserved_qty || 0), 0)
      : Number(plain.reserved_quantity || 0);
    const damagedQty = balances.reduce((s, b) => s + Number(b.damaged_qty || 0), 0);
    const availableQty = balances.length
      ? balances.reduce((s, b) => s + getAvailableQty(b), 0)
      : Math.max(0, physicalQty - reservedQty);

    const buyPrice = Number(primaryBal?.purchase_cost ?? plain.cost_price ?? 0);
    const wholesaleSellPrice = Number(
      plain.wholesalePrice?.base_wholesale_price ?? primaryBal?.selling_price ?? plain.discount_price ?? plain.price ?? 0
    );
    const mrp = Number(plain.price || 0);
    const { grossProfitPerUnit, grossProfitMargin } = computeProfitMetrics(wholesaleSellPrice, buyPrice);
    const threshold = Number(primaryBal?.low_stock_threshold ?? plain.low_stock_threshold ?? 5);

    return {
      id: plain.id,
      name: plain.name,
      sku: plain.sku,
      barcode: plain.barcode,
      image: plain.image,
      description: plain.description,
      categoryId: plain.category_id,
      categoryName: plain.category?.name || "Uncategorized",
      unit: plain.unit,
      unitValue: plain.unit_value,
      buyPrice,
      wholesaleSellPrice,
      mrp,
      gstRate: Number(plain.gst_rate || 5),
      hsnCode: plain.hsn_code,
      moq: Number(plain.wholesalePrice?.moq ?? plain.moq ?? 1),
      grossProfitPerUnit,
      grossProfitMargin,
      physicalQty,
      reservedQty,
      availableQty,
      damagedQty,
      lowStockThreshold: threshold,
      stockValue: Number((physicalQty * buyPrice).toFixed(2)),
      locationCode: primaryBal?.location?.location_code || "UNASSIGNED",
      locationId: primaryBal?.location_id || null,
      batchNumber: primaryBal?.batch_number || null,
      expiryDate: primaryBal?.expiry_date || null,
      isAvailable: Boolean(plain.is_available),
      isB2bEnabled: Boolean(plain.is_b2b_enabled),
      updatedAt: plain.updated_at,
    };
  });

  if (stockStatus === "low") rows = rows.filter((r) => r.availableQty > 0 && r.availableQty <= r.lowStockThreshold);
  else if (stockStatus === "out") rows = rows.filter((r) => r.availableQty <= 0);
  else if (stockStatus === "in_stock") rows = rows.filter((r) => r.availableQty > 0);

  if (sort === "name_asc") rows.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === "name_desc") rows.sort((a, b) => b.name.localeCompare(a.name));
  else if (sort === "stock_asc") rows.sort((a, b) => a.availableQty - b.availableQty);
  else if (sort === "stock_desc") rows.sort((a, b) => b.availableQty - a.availableQty);
  else if (sort === "margin_desc") rows.sort((a, b) => b.grossProfitMargin - a.grossProfitMargin);
  else if (sort === "price_asc") rows.sort((a, b) => a.wholesaleSellPrice - b.wholesaleSellPrice);

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 25));
  const total = rows.length;
  const paginated = rows.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  res.json({
    success: true,
    data: {
      products: paginated,
      pagination: { page: pageNum, limit: pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    },
  });
});

/**
 * GET /api/warehouse/products/:id
 */
const getWarehouseProductById = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const product = await Product.findByPk(req.params.id, {
    include: [
      { model: Category, as: "category", attributes: ["id", "name"] },
      { model: WholesalePrice, as: "wholesalePrice", required: false },
      {
        model: InventoryBalance,
        as: "inventoryBalances",
        where: { owner_type: "WAREHOUSE", warehouse_id: centralWh.id },
        required: false,
        include: [{ model: WarehouseLocation, as: "location", attributes: ["id", "location_code"] }],
      },
    ],
  });
  if (!product) throw new AppError("Product not found", 404, "PRODUCT_NOT_FOUND");

  const [movements, history] = await Promise.all([
    StockMovement.findAll({
      where: { product_id: product.id },
      order: [["created_at", "DESC"]],
      limit: 30,
    }),
    AuditLog.findAll({
      where: { entity_type: "PRODUCT", entity_id: String(product.id) },
      order: [["created_at", "DESC"]],
      limit: 20,
    }),
  ]);

  res.json({ success: true, data: { product, movements, history } });
});

/**
 * POST /api/warehouse/products
 */
const createWarehouseProduct = asyncHandler(async (req, res) => {
  const {
    name,
    sku,
    barcode,
    categoryId,
    description,
    image,
    unit = "pack",
    unitValue,
    buyPrice = 0,
    wholesaleSellPrice,
    mrp,
    gstRate = 5,
    hsnCode,
    moq = 1,
    lowStockThreshold = 5,
    openingStock = 0,
    locationId,
    batchNumber,
    expiryDate,
    isAvailable = true,
    isB2bEnabled = true,
  } = req.body;

  if (!name || !categoryId || mrp === undefined) {
    throw new AppError("Product name, categoryId, and MRP are required", 400, "MISSING_FIELDS");
  }
  const normalizedSku = sku ? String(sku).trim().toUpperCase() : null;
  if (normalizedSku) {
    const existingSku = await Product.findOne({ where: { sku: normalizedSku } });
    if (existingSku) throw new AppError(`SKU '${normalizedSku}' already exists`, 409, "DUPLICATE_SKU");
  }

  const parsedMrp = Number(mrp);
  const parsedBuy = Number(buyPrice || 0);
  const parsedWholesale = wholesaleSellPrice !== undefined && wholesaleSellPrice !== "" ? Number(wholesaleSellPrice) : parsedMrp;
  if (parsedMrp < 0 || parsedBuy < 0 || parsedWholesale < 0) {
    throw new AppError("Prices cannot be negative", 400, "INVALID_PRICE");
  }

  const product = await sequelize.transaction(async (t) => {
    const centralWh = await getCentralWarehouse(t);
    const created = await Product.create(
      {
        category_id: Number(categoryId),
        name: String(name).trim(),
        slug: `${slugify(name)}-${Math.floor(1000 + Math.random() * 9000)}`,
        description: description || null,
        image: image || "/placeholder-product.svg",
        sku: normalizedSku,
        barcode: barcode ? String(barcode).trim() : null,
        price: parsedMrp,
        discount_price: parsedWholesale < parsedMrp ? parsedWholesale : null,
        unit,
        unit_value: unitValue || null,
        stock_quantity: Math.max(0, Number(openingStock || 0)),
        low_stock_threshold: Math.max(0, Number(lowStockThreshold || 5)),
        is_available: Boolean(isAvailable),
        is_b2b_enabled: Boolean(isB2bEnabled),
        is_b2c_enabled: true,
        hsn_code: hsnCode || null,
        gst_rate: Number(gstRate || 5),
        moq: Math.max(1, Number(moq || 1)),
        cost_price: parsedBuy,
      },
      { transaction: t }
    );

    await WholesalePrice.create(
      {
        product_id: created.id,
        base_wholesale_price: parsedWholesale,
        moq: Math.max(1, Number(moq || 1)),
        is_active: Boolean(isB2bEnabled),
      },
      { transaction: t }
    );

    const balance = await InventoryBalance.create(
      {
        product_id: created.id,
        owner_type: "WAREHOUSE",
        owner_id: centralWh.id,
        warehouse_id: centralWh.id,
        stock_source: "WAREHOUSE",
        physical_qty: 0,
        reserved_qty: 0,
        location_id: locationId ? Number(locationId) : null,
        purchase_cost: parsedBuy,
        selling_price: parsedWholesale,
        batch_number: batchNumber || null,
        expiry_date: expiryDate || null,
        low_stock_threshold: Math.max(0, Number(lowStockThreshold || 5)),
      },
      { transaction: t }
    );

    const qty = Math.max(0, Math.floor(Number(openingStock || 0)));
    if (qty > 0) {
      await applyBalanceMovement(
        balance.id,
        {
          movementType: "OPENING_STOCK",
          quantityDelta: qty,
          referenceType: "PRODUCT_CREATE",
          referenceId: created.id,
          reason: "Initial opening stock on product creation",
          performedById: req.user.id,
        },
        t
      );
    }

    await logAudit({
      userId: req.user.id,
      action: "CREATE_PRODUCT",
      entityType: "PRODUCT",
      entityId: created.id,
      afterData: { sku: normalizedSku, buyPrice: parsedBuy, wholesaleSellPrice: parsedWholesale, mrp: parsedMrp },
      req,
      transaction: t,
    });

    return created;
  });

  res.status(201).json({ success: true, data: { product } });
});

/**
 * PUT /api/warehouse/products/:id
 */
const updateWarehouseProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) throw new AppError("Product not found", 404, "PRODUCT_NOT_FOUND");

  const {
    name,
    sku,
    barcode,
    categoryId,
    description,
    image,
    unit,
    unitValue,
    buyPrice,
    wholesaleSellPrice,
    mrp,
    gstRate,
    hsnCode,
    moq,
    lowStockThreshold,
    locationId,
    batchNumber,
    expiryDate,
    isAvailable,
    isB2bEnabled,
  } = req.body;

  const normalizedSku = sku !== undefined ? (sku ? String(sku).trim().toUpperCase() : null) : product.sku;
  if (normalizedSku && normalizedSku !== product.sku) {
    const dup = await Product.findOne({ where: { sku: normalizedSku, id: { [Op.ne]: product.id } } });
    if (dup) throw new AppError(`SKU '${normalizedSku}' already exists`, 409, "DUPLICATE_SKU");
  }

  const beforeSnapshot = {
    cost_price: Number(product.cost_price || 0),
    price: Number(product.price || 0),
    sku: product.sku,
  };

  await sequelize.transaction(async (t) => {
    const centralWh = await getCentralWarehouse(t);
    await product.update(
      {
        ...(name !== undefined && { name: String(name).trim() }),
        ...(sku !== undefined && { sku: normalizedSku }),
        ...(barcode !== undefined && { barcode: barcode ? String(barcode).trim() : null }),
        ...(categoryId !== undefined && { category_id: Number(categoryId) }),
        ...(description !== undefined && { description }),
        ...(image !== undefined && { image }),
        ...(unit !== undefined && { unit }),
        ...(unitValue !== undefined && { unit_value: unitValue }),
        ...(mrp !== undefined && { price: Number(mrp) }),
        ...(gstRate !== undefined && { gst_rate: Number(gstRate) }),
        ...(hsnCode !== undefined && { hsn_code: hsnCode }),
        ...(moq !== undefined && { moq: Math.max(1, Number(moq)) }),
        ...(lowStockThreshold !== undefined && { low_stock_threshold: Math.max(0, Number(lowStockThreshold)) }),
        ...(buyPrice !== undefined && { cost_price: Number(buyPrice) }),
        ...(isAvailable !== undefined && { is_available: Boolean(isAvailable) }),
        ...(isB2bEnabled !== undefined && { is_b2b_enabled: Boolean(isB2bEnabled) }),
      },
      { transaction: t }
    );

    if (wholesaleSellPrice !== undefined || moq !== undefined || isB2bEnabled !== undefined) {
      const [wp] = await WholesalePrice.findOrCreate({
        where: { product_id: product.id },
        defaults: {
          product_id: product.id,
          base_wholesale_price: Number(wholesaleSellPrice ?? product.price),
          moq: Math.max(1, Number(moq ?? product.moq ?? 1)),
          is_active: isB2bEnabled !== undefined ? Boolean(isB2bEnabled) : true,
        },
        transaction: t,
      });
      await wp.update(
        {
          ...(wholesaleSellPrice !== undefined && { base_wholesale_price: Number(wholesaleSellPrice) }),
          ...(moq !== undefined && { moq: Math.max(1, Number(moq)) }),
          ...(isB2bEnabled !== undefined && { is_active: Boolean(isB2bEnabled) }),
        },
        { transaction: t }
      );
    }

    const [bal] = await InventoryBalance.findOrCreate({
      where: { product_id: product.id, owner_type: "WAREHOUSE", warehouse_id: centralWh.id },
      defaults: {
        product_id: product.id,
        owner_type: "WAREHOUSE",
        owner_id: centralWh.id,
        warehouse_id: centralWh.id,
        stock_source: "WAREHOUSE",
        physical_qty: Number(product.stock_quantity || 0),
        reserved_qty: Number(product.reserved_quantity || 0),
      },
      transaction: t,
    });

    await bal.update(
      {
        ...(buyPrice !== undefined && { purchase_cost: Number(buyPrice) }),
        ...(wholesaleSellPrice !== undefined && { selling_price: Number(wholesaleSellPrice) }),
        ...(locationId !== undefined && { location_id: locationId ? Number(locationId) : null }),
        ...(batchNumber !== undefined && { batch_number: batchNumber || null }),
        ...(expiryDate !== undefined && { expiry_date: expiryDate || null }),
        ...(lowStockThreshold !== undefined && { low_stock_threshold: Math.max(0, Number(lowStockThreshold)) }),
      },
      { transaction: t }
    );

    await logAudit({
      userId: req.user.id,
      action: "UPDATE_PRODUCT",
      entityType: "PRODUCT",
      entityId: product.id,
      beforeData: beforeSnapshot,
      afterData: {
        cost_price: Number(product.cost_price || 0),
        price: Number(product.price || 0),
        wholesaleSellPrice: wholesaleSellPrice !== undefined ? Number(wholesaleSellPrice) : undefined,
        sku: product.sku,
      },
      req,
      transaction: t,
    });
  });

  res.json({ success: true, data: { product } });
});

/**
 * PATCH /api/warehouse/products/:id/status
 */
const toggleWarehouseProductStatus = asyncHandler(async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) throw new AppError("Product not found", 404, "PRODUCT_NOT_FOUND");
  const nextAvailable = req.body.isAvailable !== undefined ? Boolean(req.body.isAvailable) : !product.is_available;
  await product.update({ is_available: nextAvailable });
  await logAudit({
    userId: req.user.id,
    action: "TOGGLE_PRODUCT_STATUS",
    entityType: "PRODUCT",
    entityId: product.id,
    afterData: { is_available: nextAvailable },
    req,
  });
  res.json({ success: true, data: { product } });
});

/**
 * POST /api/warehouse/products/bulk-update
 */
const bulkUpdateProducts = asyncHandler(async (req, res) => {
  const { productIds, isAvailable, isB2bEnabled, categoryId, gstRate } = req.body;
  if (!Array.isArray(productIds) || productIds.length === 0) {
    throw new AppError("productIds array is required", 400, "MISSING_IDS");
  }
  const updates = {};
  if (isAvailable !== undefined) updates.is_available = Boolean(isAvailable);
  if (isB2bEnabled !== undefined) updates.is_b2b_enabled = Boolean(isB2bEnabled);
  if (categoryId !== undefined && categoryId !== "") updates.category_id = Number(categoryId);
  if (gstRate !== undefined && gstRate !== "") updates.gst_rate = Number(gstRate);

  if (Object.keys(updates).length === 0) {
    throw new AppError("No fields to update", 400, "NO_UPDATES");
  }

  await sequelize.transaction(async (t) => {
    await Product.update(updates, { where: { id: { [Op.in]: productIds.map(Number) } }, transaction: t });
    if (isB2bEnabled !== undefined) {
      await WholesalePrice.update(
        { is_active: Boolean(isB2bEnabled) },
        { where: { product_id: { [Op.in]: productIds.map(Number) } }, transaction: t }
      );
    }
    await logAudit({
      userId: req.user.id,
      action: "BULK_UPDATE_PRODUCTS",
      entityType: "PRODUCT",
      entityId: `${productIds.length}_items`,
      afterData: { productIds, updates },
      req,
      transaction: t,
    });
  });

  res.json({ success: true, message: `Updated ${productIds.length} products` });
});

/**
 * POST /api/warehouse/products/upload-image
 */
const uploadProductImage = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError("No image file uploaded", 400, "NO_FILE");
  const imageUrl = `/uploads/products/${req.file.filename}`;
  res.status(201).json({ success: true, data: { imageUrl, filename: req.file.filename } });
});

/**
 * GET /api/warehouse/categories & POST /api/warehouse/categories
 */
const getWarehouseCategories = asyncHandler(async (req, res) => {
  const categories = await Category.findAll({
    include: [{ model: Product, as: "products", attributes: ["id", "stock_quantity", "is_available"], required: false }],
    order: [["name", "ASC"]],
  });
  const formatted = categories.map((c) => {
    const plain = c.toJSON();
    const prods = plain.products || [];
    return {
      id: plain.id,
      name: plain.name,
      slug: plain.slug,
      image: plain.image,
      is_active: plain.is_active,
      productCount: prods.length,
      activeCount: prods.filter((p) => p.is_available).length,
      totalStock: prods.reduce((s, p) => s + Number(p.stock_quantity || 0), 0),
    };
  });
  res.json({ success: true, data: { categories: formatted } });
});

const createWarehouseCategory = asyncHandler(async (req, res) => {
  const { name, image, is_active = true } = req.body;
  if (!name) throw new AppError("Category name is required", 400, "MISSING_NAME");
  const slug = slugify(name);
  const existing = await Category.findOne({ where: { slug } });
  if (existing) throw new AppError("Category already exists", 409, "DUPLICATE_CATEGORY");
  const category = await Category.create({ name: String(name).trim(), slug, image: image || null, is_active: Boolean(is_active) });
  res.status(201).json({ success: true, data: { category } });
});

/**
 * Server-side Excel helpers
 */
const EXCEL_HEADERS = [
  "sku",
  "barcode",
  "name",
  "category",
  "description",
  "unit",
  "unit_value",
  "buy_price",
  "wholesale_price",
  "mrp",
  "gst_rate",
  "moq",
  "min_stock",
  "opening_stock",
  "batch_number",
  "expiry_date",
  "image_url",
  "status",
];

const verifyExcelMagicBytes = (buffer, originalname) => {
  const ext = path.extname(originalname || "").toLowerCase();
  if (![".xlsx", ".xls"].includes(ext)) {
    throw new AppError("Only .xlsx or .xls Excel files are allowed", 400, "INVALID_EXCEL_EXT");
  }
  if (!buffer || buffer.length < 4) {
    throw new AppError("Uploaded Excel file is empty or corrupted", 400, "EMPTY_EXCEL");
  }
  const isZipPk = buffer[0] === 0x50 && buffer[1] === 0x4b; // .xlsx
  const isOle = buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0; // .xls
  if (!isZipPk && !isOle) {
    throw new AppError("Invalid Excel binary signature", 400, "INVALID_EXCEL_SIGNATURE");
  }
};

const parseAndValidateExcelBuffer = async (buffer, originalname, mode = "CREATE_NEW") => {
  verifyExcelMagicBytes(buffer, originalname);
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) throw new AppError("Workbook has no sheets", 400, "NO_SHEETS");

  const rawRows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: "" });
  if (rawRows.length === 0) throw new AppError("Excel sheet contains no data rows", 400, "NO_ROWS");
  if (rawRows.length > 2000) throw new AppError("Maximum 2000 rows per import batch", 400, "TOO_MANY_ROWS");

  const [categories, existingProducts] = await Promise.all([
    Category.findAll(),
    Product.findAll({ attributes: ["id", "sku"] }),
  ]);

  const categoryByName = new Map(categories.map((c) => [c.name.trim().toLowerCase(), c]));
  const existingSkuSet = new Set(existingProducts.filter((p) => p.sku).map((p) => String(p.sku).trim().toUpperCase()));
  const seenInFile = new Set();

  const validRows = [];
  const errors = [];

  rawRows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const row = {};
    for (const [k, v] of Object.entries(raw)) {
      row[String(k).trim().toLowerCase().replace(/\s+/g, "_")] = typeof v === "string" ? v.trim() : v;
    }

    const rowErrors = [];
    const sku = String(row.sku || "").trim().toUpperCase();
    const name = String(row.name || row.product_name || "").trim();
    const catName = String(row.category || "").trim();
    const buyPrice = row.buy_price !== "" ? Number(row.buy_price) : 0;
    const wholesalePrice = row.wholesale_price !== "" ? Number(row.wholesale_price) : Number(row.mrp || 0);
    const mrp = Number(row.mrp);
    const gstRate = row.gst_rate !== "" ? Number(row.gst_rate) : 5;
    const moq = row.moq !== "" ? Math.floor(Number(row.moq)) : 1;
    const minStock = row.min_stock !== "" ? Math.floor(Number(row.min_stock)) : 5;
    const openingStock = row.opening_stock !== "" ? Math.floor(Number(row.opening_stock)) : 0;
    const imageUrl = String(row.image_url || "").trim();

    if (!sku) rowErrors.push("SKU is required");
    if (!name) rowErrors.push("Product name is required");
    if (!catName) rowErrors.push("Category is required");
    const matchedCategory = catName ? categoryByName.get(catName.toLowerCase()) : null;
    if (catName && !matchedCategory) rowErrors.push(`Unknown category '${catName}'`);

    if (sku && seenInFile.has(sku)) rowErrors.push(`Duplicate SKU '${sku}' in file`);
    if (sku) seenInFile.add(sku);

    if (mode === "CREATE_NEW" && sku && existingSkuSet.has(sku)) {
      rowErrors.push(`SKU '${sku}' already exists in database`);
    }
    if (mode === "UPDATE_BY_SKU" && sku && !existingSkuSet.has(sku)) {
      rowErrors.push(`SKU '${sku}' not found for update`);
    }

    if (isNaN(mrp) || mrp <= 0) rowErrors.push("Invalid MRP (must be > 0)");
    if (isNaN(buyPrice) || buyPrice < 0) rowErrors.push("Invalid buy_price");
    if (isNaN(wholesalePrice) || wholesalePrice <= 0) rowErrors.push("Invalid wholesale_price");
    if (isNaN(gstRate) || gstRate < 0 || gstRate > 28) rowErrors.push("Invalid gst_rate (0-28)");
    if (isNaN(openingStock) || openingStock < 0) rowErrors.push("Invalid opening_stock (must be >= 0)");
    if (imageUrl && !/^(\/uploads\/|\/placeholder|https?:\/\/)/i.test(imageUrl)) {
      rowErrors.push("Invalid image_url (must start with /uploads/ or http(s)://)");
    }

    if (rowErrors.length > 0) {
      errors.push({ row: rowNum, sku: sku || "-", name: name || "-", error: rowErrors.join("; ") });
    } else {
      validRows.push({
        row: rowNum,
        sku,
        barcode: String(row.barcode || "").trim() || null,
        name,
        categoryId: matchedCategory.id,
        categoryName: matchedCategory.name,
        description: String(row.description || "").trim() || null,
        unit: String(row.unit || "pack").trim(),
        unitValue: String(row.unit_value || "").trim() || null,
        buyPrice,
        wholesalePrice,
        mrp,
        gstRate,
        moq: Math.max(1, moq),
        minStock: Math.max(0, minStock),
        openingStock,
        batchNumber: String(row.batch_number || "").trim() || null,
        expiryDate: String(row.expiry_date || "").trim() || null,
        imageUrl: imageUrl || "/placeholder-product.svg",
        isAvailable: String(row.status || "ACTIVE").toUpperCase() !== "INACTIVE",
      });
    }
  });

  return { totalRows: rawRows.length, validRows, errors };
};

/**
 * GET /api/warehouse/excel/template
 */
const downloadExcelTemplate = asyncHandler(async (req, res) => {
  const wb = XLSX.utils.book_new();
  const sample = [
    {
      sku: "RUCHI-DEMO-101",
      barcode: "8901234567890",
      name: "Ruchi Gold Basmati Rice 5kg",
      category: "Atta, Rice & Dal",
      description: "Aged long-grain basmati rice wholesale pack",
      unit: "bag",
      unit_value: "5 kg",
      buy_price: 420,
      wholesale_price: 485,
      mrp: 560,
      gst_rate: 5,
      moq: 5,
      min_stock: 10,
      opening_stock: 50,
      batch_number: "BATCH-2026-01",
      expiry_date: "2027-12-31",
      image_url: "/placeholder-product.svg",
      status: "ACTIVE",
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample, { header: EXCEL_HEADERS });
  XLSX.utils.book_append_sheet(wb, ws, "Products");

  const instructions = [
    { Field: "sku", Requirement: "Required, unique uppercase SKU" },
    { Field: "name", Requirement: "Required product name" },
    { Field: "category", Requirement: "Must match an existing Ruchi Store category name" },
    { Field: "buy_price / wholesale_price / mrp", Requirement: "Numeric values (>= 0)" },
    { Field: "opening_stock", Requirement: "Only applied if stock mode is OPENING_STOCK or STOCK_RECEIPT" },
    { Field: "status", Requirement: "ACTIVE or INACTIVE" },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(instructions), "Instructions");

  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", 'attachment; filename="ruchi_warehouse_product_template.xlsx"');
  res.send(buf);
});

/**
 * GET /api/warehouse/excel/export
 */
const exportProductsExcel = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const products = await Product.findAll({
    include: [
      { model: Category, as: "category", attributes: ["name"] },
      { model: WholesalePrice, as: "wholesalePrice", required: false },
      { model: InventoryBalance, as: "inventoryBalances", where: { owner_type: "WAREHOUSE", warehouse_id: centralWh.id }, required: false },
    ],
    order: [["name", "ASC"]],
  });

  const exportRows = products.map((p) => {
    const bal = (p.inventoryBalances || [])[0];
    const physical = bal ? Number(bal.physical_qty || 0) : Number(p.stock_quantity || 0);
    const reserved = bal ? Number(bal.reserved_qty || 0) : Number(p.reserved_quantity || 0);
    const available = bal ? getAvailableQty(bal) : Math.max(0, physical - reserved);
    const buy = Number(bal?.purchase_cost ?? p.cost_price ?? 0);
    const sell = Number(p.wholesalePrice?.base_wholesale_price ?? p.price ?? 0);
    const { grossProfitPerUnit, grossProfitMargin } = computeProfitMetrics(sell, buy);

    return {
      sku: p.sku || "",
      barcode: p.barcode || "",
      name: p.name,
      category: p.category?.name || "",
      unit: p.unit,
      unit_value: p.unit_value || "",
      buy_price: buy,
      wholesale_price: sell,
      mrp: Number(p.price || 0),
      gst_rate: Number(p.gst_rate || 5),
      gross_profit_per_unit: grossProfitPerUnit,
      gross_margin_pct: grossProfitMargin,
      physical_stock: physical,
      reserved_stock: reserved,
      available_stock: available,
      min_stock: Number(bal?.low_stock_threshold ?? p.low_stock_threshold ?? 5),
      batch_number: bal?.batch_number || "",
      expiry_date: bal?.expiry_date || "",
      status: p.is_available ? "ACTIVE" : "INACTIVE",
    };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(exportRows), "Warehouse_Products");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="ruchi_warehouse_products_${new Date().toISOString().slice(0, 10)}.xlsx"`);
  res.send(buf);
});

/**
 * POST /api/warehouse/excel/preview
 */
const previewExcelImport = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError("Excel file is required", 400, "NO_FILE");
  const mode = req.body.mode === "UPDATE_BY_SKU" ? "UPDATE_BY_SKU" : "CREATE_NEW";
  const result = await parseAndValidateExcelBuffer(req.file.buffer, req.file.originalname, mode);
  res.json({
    success: true,
    data: {
      mode,
      filename: req.file.originalname,
      totalRows: result.totalRows,
      validCount: result.validRows.length,
      errorCount: result.errors.length,
      validRows: result.validRows.slice(0, 100),
      errors: result.errors,
    },
  });
});

/**
 * POST /api/warehouse/excel/import
 */
const commitExcelImport = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError("Excel file is required", 400, "NO_FILE");
  const mode = req.body.mode === "UPDATE_BY_SKU" ? "UPDATE_BY_SKU" : "CREATE_NEW";
  const stockMode = ["NONE", "OPENING_STOCK", "STOCK_RECEIPT"].includes(req.body.stockMode) ? req.body.stockMode : "NONE";

  const { totalRows, validRows, errors } = await parseAndValidateExcelBuffer(req.file.buffer, req.file.originalname, mode);
  if (validRows.length === 0) {
    throw new AppError("No valid rows found in Excel file", 400, "NO_VALID_ROWS", errors);
  }

  let createdCount = 0;
  let updatedCount = 0;

  await sequelize.transaction(async (t) => {
    const centralWh = await getCentralWarehouse(t);

    for (const r of validRows) {
      if (mode === "CREATE_NEW") {
        const created = await Product.create(
          {
            category_id: r.categoryId,
            name: r.name,
            slug: `${slugify(r.name)}-${Math.floor(1000 + Math.random() * 9000)}`,
            description: r.description,
            image: r.imageUrl,
            sku: r.sku,
            barcode: r.barcode,
            price: r.mrp,
            discount_price: r.wholesalePrice < r.mrp ? r.wholesalePrice : null,
            unit: r.unit,
            unit_value: r.unitValue,
            stock_quantity: stockMode !== "NONE" ? r.openingStock : 0,
            low_stock_threshold: r.minStock,
            is_available: r.isAvailable,
            is_b2b_enabled: true,
            is_b2c_enabled: true,
            gst_rate: r.gstRate,
            moq: r.moq,
            cost_price: r.buyPrice,
          },
          { transaction: t }
        );

        await WholesalePrice.create(
          { product_id: created.id, base_wholesale_price: r.wholesalePrice, moq: r.moq, is_active: true },
          { transaction: t }
        );

        const bal = await InventoryBalance.create(
          {
            product_id: created.id,
            owner_type: "WAREHOUSE",
            owner_id: centralWh.id,
            warehouse_id: centralWh.id,
            stock_source: "WAREHOUSE",
            physical_qty: 0,
            reserved_qty: 0,
            purchase_cost: r.buyPrice,
            selling_price: r.wholesalePrice,
            batch_number: r.batchNumber,
            expiry_date: r.expiryDate,
            low_stock_threshold: r.minStock,
          },
          { transaction: t }
        );

        if (stockMode !== "NONE" && r.openingStock > 0) {
          await applyBalanceMovement(
            bal.id,
            {
              movementType: stockMode === "STOCK_RECEIPT" ? "GOODS_RECEIPT" : "OPENING_STOCK",
              quantityDelta: r.openingStock,
              referenceType: "EXCEL_IMPORT",
              referenceId: created.id,
              reason: `Bulk Excel import (${req.file.originalname})`,
              performedById: req.user.id,
            },
            t
          );
        }
        createdCount++;
      } else {
        const prod = await Product.findOne({ where: { sku: r.sku }, transaction: t });
        if (!prod) continue;
        await prod.update(
          {
            name: r.name,
            category_id: r.categoryId,
            description: r.description ?? prod.description,
            image: r.imageUrl || prod.image,
            barcode: r.barcode ?? prod.barcode,
            price: r.mrp,
            gst_rate: r.gstRate,
            moq: r.moq,
            low_stock_threshold: r.minStock,
            cost_price: r.buyPrice,
            is_available: r.isAvailable,
          },
          { transaction: t }
        );

        const [wp] = await WholesalePrice.findOrCreate({
          where: { product_id: prod.id },
          defaults: { product_id: prod.id, base_wholesale_price: r.wholesalePrice, moq: r.moq, is_active: true },
          transaction: t,
        });
        await wp.update({ base_wholesale_price: r.wholesalePrice, moq: r.moq }, { transaction: t });

        const [bal] = await InventoryBalance.findOrCreate({
          where: { product_id: prod.id, owner_type: "WAREHOUSE", warehouse_id: centralWh.id },
          defaults: {
            product_id: prod.id,
            owner_type: "WAREHOUSE",
            owner_id: centralWh.id,
            warehouse_id: centralWh.id,
            stock_source: "WAREHOUSE",
            physical_qty: 0,
            reserved_qty: 0,
          },
          transaction: t,
        });
        await bal.update(
          {
            purchase_cost: r.buyPrice,
            selling_price: r.wholesalePrice,
            batch_number: r.batchNumber ?? bal.batch_number,
            expiry_date: r.expiryDate ?? bal.expiry_date,
            low_stock_threshold: r.minStock,
          },
          { transaction: t }
        );

        if (stockMode === "STOCK_RECEIPT" && r.openingStock > 0) {
          await applyBalanceMovement(
            bal.id,
            {
              movementType: "GOODS_RECEIPT",
              quantityDelta: r.openingStock,
              referenceType: "EXCEL_IMPORT",
              referenceId: prod.id,
              reason: `Bulk Excel stock receipt (${req.file.originalname})`,
              performedById: req.user.id,
            },
            t
          );
        }
        updatedCount++;
      }
    }

    await logAudit({
      userId: req.user.id,
      action: "EXCEL_BULK_IMPORT",
      entityType: "EXCEL_IMPORT",
      entityId: `${Date.now()}`,
      afterData: {
        filename: req.file.originalname,
        mode,
        stockMode,
        totalRows,
        createdCount,
        updatedCount,
        errorCount: errors.length,
      },
      req,
      transaction: t,
    });
  });

  res.status(201).json({
    success: true,
    data: { mode, stockMode, totalRows, createdCount, updatedCount, errorCount: errors.length, errors },
  });
});

/**
 * GET /api/warehouse/excel/history
 */
const getExcelImportHistory = asyncHandler(async (req, res) => {
  const logs = await AuditLog.findAll({
    where: { entity_type: "EXCEL_IMPORT" },
    order: [["created_at", "DESC"]],
    limit: 30,
  });
  res.json({ success: true, data: { history: logs } });
});

/**
 * GET /api/warehouse/movements
 */
const getStockMovements = asyncHandler(async (req, res) => {
  const { search = "", movementType, page = 1, limit = 30 } = req.query;
  const where = {};
  if (movementType) where.movement_type = movementType;

  const movements = await StockMovement.findAll({
    where,
    include: [
      { model: InventoryBalance, as: "balance", where: { owner_type: "WAREHOUSE" }, attributes: ["id", "stock_source"] },
      { model: Product, as: "product", attributes: ["id", "name", "sku", "image"] },
    ],
    order: [["created_at", "DESC"]],
    limit: 300,
  });

  const userIds = [...new Set(movements.map((m) => m.performed_by_id).filter(Boolean))];
  const users = userIds.length
    ? await User.findAll({ where: { id: userIds }, attributes: ["id", "name", "role"] })
    : [];
  const userMap = new Map(users.map((u) => [u.id, u.toJSON()]));

  const enriched = movements.map((m) => {
    const plain = m.toJSON();
    plain.performedBy = userMap.get(plain.performed_by_id) || null;
    return plain;
  });

  let filtered = enriched;
  if (search) {
    const q = search.toLowerCase();
    filtered = enriched.filter(
      (m) =>
        m.product?.name?.toLowerCase().includes(q) ||
        m.product?.sku?.toLowerCase().includes(q) ||
        m.reason?.toLowerCase().includes(q)
    );
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 30));
  res.json({
    success: true,
    data: {
      movements: filtered.slice((pageNum - 1) * pageSize, pageNum * pageSize),
      pagination: { page: pageNum, limit: pageSize, total: filtered.length, totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)) },
    },
  });
});

/**
 * GET /api/warehouse/reports
 */
const getWarehouseReports = asyncHandler(async (req, res) => {
  const { type = "inventory", format } = req.query;
  const centralWh = await getCentralWarehouse();
  let rows = [];

  if (["inventory", "valuation", "low_stock", "expiry"].includes(type)) {
    const balances = await InventoryBalance.findAll({
      where: { owner_type: "WAREHOUSE", warehouse_id: centralWh.id },
      include: [
        { model: Product, as: "product", include: [{ model: Category, as: "category", attributes: ["name"] }, { model: WholesalePrice, as: "wholesalePrice", required: false }] },
        { model: WarehouseLocation, as: "location", attributes: ["location_code"] },
      ],
    });
    const thirtyDaysLater = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    rows = balances.map((b) => {
      const available = getAvailableQty(b);
      const buy = Number(b.purchase_cost ?? b.product?.cost_price ?? 0);
      const sell = Number(b.product?.wholesalePrice?.base_wholesale_price ?? b.selling_price ?? b.product?.price ?? 0);
      const { grossProfitPerUnit, grossProfitMargin } = computeProfitMetrics(sell, buy);
      return {
        sku: b.product?.sku || "",
        productName: b.product?.name || "",
        category: b.product?.category?.name || "",
        location: b.location?.location_code || "UNASSIGNED",
        physicalQty: b.physical_qty,
        reservedQty: b.reserved_qty,
        availableQty: available,
        damagedQty: b.damaged_qty,
        threshold: b.low_stock_threshold,
        buyPrice: buy,
        sellPrice: sell,
        grossProfitPerUnit,
        grossProfitMargin,
        stockValue: Number((b.physical_qty * buy).toFixed(2)),
        batchNumber: b.batch_number || "",
        expiryDate: b.expiry_date || "",
      };
    });

    if (type === "low_stock") rows = rows.filter((r) => r.availableQty <= r.threshold);
    if (type === "expiry") rows = rows.filter((r) => r.expiryDate && r.expiryDate <= thirtyDaysLater);
  } else if (type === "orders" || type === "gross_profit") {
    const pos = await PurchaseOrder.findAll({
      include: [{ model: PurchaseOrderItem, as: "items" }],
      order: [["created_at", "DESC"]],
      limit: 200,
    });
    rows = pos.map((po) => ({
      poNumber: po.po_number,
      date: new Date(po.created_at).toISOString().slice(0, 10),
      status: po.status,
      paymentStatus: po.payment_status,
      deliveryMethod: po.delivery_method,
      itemCount: (po.items || []).length,
      totalAmount: Number(po.total_amount || 0),
    }));
  } else if (type === "suppliers") {
    const spos = await SupplierPurchaseOrder.findAll({
      include: [{ model: Supplier, as: "supplier", attributes: ["name", "code"] }],
      order: [["created_at", "DESC"]],
    });
    rows = spos.map((s) => ({
      spoNumber: s.spo_number,
      supplier: s.supplier?.name || "",
      supplierCode: s.supplier?.code || "",
      status: s.status,
      totalAmount: Number(s.total_amount || 0),
      createdAt: new Date(s.created_at).toISOString().slice(0, 10),
    }));
  } else if (type === "movements") {
    const mvs = await StockMovement.findAll({
      include: [{ model: Product, as: "product", attributes: ["name", "sku"] }],
      order: [["created_at", "DESC"]],
      limit: 200,
    });
    rows = mvs.map((m) => ({
      date: new Date(m.created_at).toISOString().slice(0, 19).replace("T", " "),
      sku: m.product?.sku || "",
      product: m.product?.name || "",
      type: m.movement_type,
      delta: m.quantity_delta,
      beforeQty: m.before_qty,
      afterQty: m.after_qty,
      reason: m.reason || "",
    }));
  } else if (type === "staff_activity") {
    const logs = await AuditLog.findAll({
      order: [["created_at", "DESC"]],
      limit: 150,
    });
    rows = logs.map((l) => ({
      date: new Date(l.createdAt || l.created_at || Date.now()).toISOString().slice(0, 19).replace("T", " "),
      userId: l.user_id || "",
      action: l.action,
      entity: `${l.entity_type}:${l.entity_id}`,
    }));
  }

  if (format === "xlsx") {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ message: "No records" }]), type.slice(0, 30));
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="ruchi_warehouse_${type}_report.xlsx"`);
    return res.send(buf);
  }

  res.json({ success: true, data: { type, count: rows.length, rows } });
});

/**
 * GET /api/warehouse/notifications
 */
const getWarehouseNotifications = asyncHandler(async (req, res) => {
  const centralWh = await getCentralWarehouse();
  const thirtyDaysLater = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [balances, pendingAdj, newOrders, userNotifs] = await Promise.all([
    InventoryBalance.findAll({
      where: { owner_type: "WAREHOUSE", warehouse_id: centralWh.id },
      include: [{ model: Product, as: "product", attributes: ["id", "name", "sku"] }],
    }),
    StockAdjustmentRequest.count({ where: { status: "PENDING" } }),
    PurchaseOrder.count({ where: { status: { [Op.in]: ["SUBMITTED", "CONFIRMED", "PAID"] } } }),
    Notification.findAll({ where: { user_id: req.user.id }, order: [["created_at", "DESC"]], limit: 20 }),
  ]);

  const alerts = [];
  if (newOrders > 0) {
    alerts.push({ id: "po-new", severity: "info", title: `${newOrders} Wholesale Orders Pending Fulfilment`, href: "/warehouse/orders" });
  }
  if (pendingAdj > 0) {
    alerts.push({ id: "adj-pending", severity: "warning", title: `${pendingAdj} Stock Adjustment Requests Awaiting Review`, href: "/warehouse/adjustments" });
  }
  for (const b of balances) {
    const avail = getAvailableQty(b);
    if (avail <= 0) {
      alerts.push({ id: `oos-${b.id}`, severity: "critical", title: `Out of Stock: ${b.product?.name} (${b.product?.sku || ""})`, href: "/warehouse/inventory" });
    } else if (avail <= b.low_stock_threshold) {
      alerts.push({ id: `low-${b.id}`, severity: "warning", title: `Low Stock (${avail} left): ${b.product?.name}`, href: "/warehouse/inventory" });
    }
    if (b.expiry_date && String(b.expiry_date) <= thirtyDaysLater) {
      alerts.push({ id: `exp-${b.id}`, severity: "warning", title: `Expiring (${b.expiry_date}): ${b.product?.name}`, href: "/warehouse/inventory" });
    }
  }

  res.json({ success: true, data: { alerts: alerts.slice(0, 30), notifications: userNotifs } });
});

/**
 * GET /api/warehouse/staff
 */
const getWarehouseStaff = asyncHandler(async (req, res) => {
  const staff = await User.findAll({
    where: { role: { [Op.in]: ["WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "ADMIN"] } },
    attributes: ["id", "name", "email", "phone", "role", "is_blocked", "created_at"],
    order: [["role", "ASC"], ["name", "ASC"]],
  });
  const tasks = await WarehouseTask.findAll({ order: [["created_at", "DESC"]], limit: 50 });
  res.json({ success: true, data: { staff, recentTasks: tasks } });
});

module.exports = {
  getEnhancedDashboard,
  getWarehouseProducts,
  getWarehouseProductById,
  createWarehouseProduct,
  updateWarehouseProduct,
  toggleWarehouseProductStatus,
  bulkUpdateProducts,
  uploadProductImage,
  getWarehouseCategories,
  createWarehouseCategory,
  downloadExcelTemplate,
  exportProductsExcel,
  previewExcelImport,
  commitExcelImport,
  getExcelImportHistory,
  getStockMovements,
  getWarehouseReports,
  getWarehouseNotifications,
  getWarehouseStaff,
};
