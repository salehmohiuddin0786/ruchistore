const { Supplier, SupplierPurchaseOrder, Warehouse } = require("../models");
const { AppError, asyncHandler } = require("../middleware/error.middleware");

const getSuppliers = asyncHandler(async (req, res) => {
  const suppliers = await Supplier.findAll({ order: [["name", "ASC"]] });
  res.json({ success: true, data: { suppliers } });
});

const createSupplier = asyncHandler(async (req, res) => {
  const { name, code, contactName, phone, email, gstin, address } = req.body;
  if (!name || !code) {
    throw new AppError("Supplier name and code are required", 400, "MISSING_FIELDS");
  }
  const supplier = await Supplier.create({
    name,
    code: String(code).toUpperCase(),
    contact_name: contactName || null,
    phone: phone || null,
    email: email || null,
    gstin: gstin || null,
    address: address || null,
  });
  res.status(201).json({ success: true, data: { supplier } });
});

const getSupplierPurchaseOrders = asyncHandler(async (req, res) => {
  const orders = await SupplierPurchaseOrder.findAll({
    include: [
      { model: Supplier, as: "supplier", attributes: ["id", "name", "code"] },
      { model: Warehouse, as: "warehouse", attributes: ["id", "name", "code"] },
    ],
    order: [["created_at", "DESC"]],
  });
  res.json({ success: true, data: { supplierPurchaseOrders: orders } });
});

const createSupplierPurchaseOrder = asyncHandler(async (req, res) => {
  const { supplierId, warehouseId, totalAmount = 0, notes } = req.body;
  if (!supplierId || !warehouseId) {
    throw new AppError("supplierId and warehouseId are required", 400, "MISSING_FIELDS");
  }
  const spoNumber = `SPO-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
  const spo = await SupplierPurchaseOrder.create({
    spo_number: spoNumber,
    supplier_id: supplierId,
    warehouse_id: warehouseId,
    created_by_id: req.user.id,
    status: "ORDERED",
    total_amount: totalAmount,
    notes: notes || null,
  });
  res.status(201).json({ success: true, data: { supplierPurchaseOrder: spo } });
});

module.exports = {
  getSuppliers,
  createSupplier,
  getSupplierPurchaseOrders,
  createSupplierPurchaseOrder,
};
