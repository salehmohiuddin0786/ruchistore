const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/stockTransfer.controller");
const { protect, authorize } = require("../middleware/auth.middleware");

router.use(protect);

router.get("/", authorize("SHOP_OWNER", "WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "DELIVERY_PARTNER", "ADMIN"), ctrl.listTransfers);
router.post("/", authorize("SHOP_OWNER", "ADMIN"), ctrl.requestTransfer);
router.post("/:id/review", authorize("WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "ADMIN"), ctrl.reviewTransfer);
router.post("/:id/dispatch", authorize("WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "ADMIN"), ctrl.dispatchTransfer);
router.post("/:id/delivery", authorize("DELIVERY_PARTNER", "WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "ADMIN"), ctrl.updateDelivery);

module.exports = router;
