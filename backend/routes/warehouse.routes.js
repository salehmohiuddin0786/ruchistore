const express = require("express");
const multer = require("multer");
const router = express.Router();
const warehouseController = require("../controllers/warehouse.controller");
const warehouseExt = require("../controllers/warehouseExtended.controller");
const { protect, authorize } = require("../middleware/auth.middleware");
const { uploadProduct } = require("../middleware/upload.middleware");

const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

router.use(protect);
router.use(authorize("WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "ADMIN"));

// Dashboard & Settings
router.get("/dashboard", warehouseController.getDashboard);
router.get("/dashboard-analytics", warehouseExt.getEnhancedDashboard);
router.patch("/settings", authorize("WAREHOUSE_MANAGER", "ADMIN"), warehouseController.updateWarehouseSettings);

// Products & Categories Management (Warehouse)
router.get("/products", warehouseExt.getWarehouseProducts);
router.get("/products/:id", warehouseExt.getWarehouseProductById);
router.post("/products/upload-image", uploadProduct.single("image"), warehouseExt.uploadProductImage);
router.post("/products/bulk-update", authorize("WAREHOUSE_MANAGER", "ADMIN"), warehouseExt.bulkUpdateProducts);
router.post("/products", warehouseExt.createWarehouseProduct);
router.put("/products/:id", warehouseExt.updateWarehouseProduct);
router.patch("/products/:id/status", warehouseExt.toggleWarehouseProductStatus);

router.get("/categories", warehouseExt.getWarehouseCategories);
router.post("/categories", authorize("WAREHOUSE_MANAGER", "ADMIN"), warehouseExt.createWarehouseCategory);

// Bulk Excel Import & Export
router.get("/excel/template", warehouseExt.downloadExcelTemplate);
router.get("/excel/export", warehouseExt.exportProductsExcel);
router.get("/excel/history", warehouseExt.getExcelImportHistory);
router.post("/excel/preview", uploadExcel.single("file"), warehouseExt.previewExcelImport);
router.post("/excel/import", uploadExcel.single("file"), warehouseExt.commitExcelImport);

// Stock Movements, Reports, Notifications & Staff
router.get("/movements", warehouseExt.getStockMovements);
router.get("/reports", warehouseExt.getWarehouseReports);
router.get("/notifications", warehouseExt.getWarehouseNotifications);
router.get("/staff", authorize("WAREHOUSE_MANAGER", "ADMIN"), warehouseExt.getWarehouseStaff);

// Wholesale Orders (visible to Warehouse Staff, Manager & Admin)
router.get("/orders", warehouseController.getWholesaleOrders);
router.get("/orders/:poId", warehouseController.getWholesaleOrderById);

// Internal Warehouse Locations (single central warehouse)
router.get("/locations", warehouseController.getLocations);
router.post("/locations", authorize("WAREHOUSE_MANAGER", "ADMIN"), warehouseController.createLocation);

// Goods Receiving (GRN)
router.get("/goods-receipts", warehouseController.getGoodsReceipts);
router.post("/goods-receipts", warehouseController.createGoodsReceipt);

// Picking, Packing, Dispatch & Pickup
router.post("/purchase-orders/:poId/pick", warehouseController.pickPurchaseOrder);
router.post("/purchase-orders/:poId/pack", warehouseController.packPurchaseOrder);
router.post("/purchase-orders/:poId/dispatch", warehouseController.dispatchPurchaseOrder);
router.post("/purchase-orders/:poId/pickup-verify", warehouseController.verifyWarehousePickup);

// Stock Adjustment Requests (Staff submits; ONLY Manager/Admin approves)
router.get("/adjustments", warehouseController.getAdjustments);
router.post("/adjustments", warehouseController.submitAdjustmentRequest);
router.post("/adjustments/:id/review", authorize("WAREHOUSE_MANAGER", "ADMIN"), warehouseController.reviewAdjustmentRequest);

// Returns Inspection
router.get("/returns", warehouseController.getReturnInspections);
router.post("/returns/inspect", warehouseController.inspectReturn);

// Staff Tasks
router.get("/tasks", warehouseController.getTasks);
router.post("/tasks", authorize("WAREHOUSE_MANAGER", "ADMIN"), warehouseController.createTask);

module.exports = router;
