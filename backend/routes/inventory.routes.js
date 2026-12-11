const express = require("express");
const router = express.Router();
const inventoryController = require("../controllers/inventory.controller");
const { protect, authorize } = require("../middleware/auth.middleware");

router.use(protect);

router.get("/shop", authorize("SHOP_OWNER", "ADMIN"), inventoryController.getShopInventory);
router.post("/adjust", authorize("SHOP_OWNER", "WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "ADMIN"), inventoryController.adjustInventory);
router.get("/movements", authorize("SHOP_OWNER", "WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "ADMIN"), inventoryController.getMovements);

module.exports = router;
