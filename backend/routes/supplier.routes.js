const express = require("express");
const router = express.Router();
const supplierController = require("../controllers/supplier.controller");
const { protect, authorize } = require("../middleware/auth.middleware");

router.use(protect);
router.use(authorize("WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "ADMIN"));

router.get("/", supplierController.getSuppliers);
router.post("/", authorize("WAREHOUSE_MANAGER", "ADMIN"), supplierController.createSupplier);
router.get("/purchase-orders", supplierController.getSupplierPurchaseOrders);
router.post("/purchase-orders", supplierController.createSupplierPurchaseOrder);

module.exports = router;
