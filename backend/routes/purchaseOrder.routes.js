const express = require("express");
const router = express.Router();
const poController = require("../controllers/purchaseOrder.controller");
const { protect, authorize } = require("../middleware/auth.middleware");

router.use(protect);

router.post("/", authorize("SHOP_OWNER", "ADMIN"), poController.createPurchaseOrder);
router.get("/", authorize("SHOP_OWNER", "WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "FINANCE_ADMIN", "ADMIN"), poController.getPurchaseOrders);
router.get("/:id", authorize("SHOP_OWNER", "WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "FINANCE_ADMIN", "ADMIN"), poController.getPurchaseOrderById);
router.post("/:id/reorder", authorize("SHOP_OWNER"), poController.reorderPurchaseOrder);
router.patch("/:id/status", authorize("SHOP_OWNER", "WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "FINANCE_ADMIN", "ADMIN"), poController.updatePurchaseOrderStatus);
router.post("/:id/confirm-receipt", authorize("SHOP_OWNER"), poController.confirmPurchaseOrderReceipt);

module.exports = router;
