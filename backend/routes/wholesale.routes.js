const express = require("express");
const router = express.Router();
const wholesaleController = require("../controllers/wholesale.controller");
const { protect, authorize } = require("../middleware/auth.middleware");

router.use(protect);
router.use(authorize("SHOP_OWNER", "ADMIN"));

router.get("/products", wholesaleController.getWholesaleProducts);
router.get("/products/:id", wholesaleController.getWholesaleProductById);
router.get("/cart", wholesaleController.getWholesaleCart);
router.post("/cart/items", wholesaleController.addToWholesaleCart);
router.patch("/cart/items/:id", wholesaleController.updateWholesaleCartItem);
router.delete("/cart/items/:id", wholesaleController.removeWholesaleCartItem);

module.exports = router;
