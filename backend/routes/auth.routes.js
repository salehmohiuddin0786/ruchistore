const express = require("express");
const router = express.Router();
const authController = require("../controllers/auth.controller");
const { protect } = require("../middleware/auth.middleware");
const { authLimiter, otpLimiter } = require("../middleware/rateLimit.middleware");

router.post("/send-otp", otpLimiter, authController.requestOtp);
router.post("/verify-otp", otpLimiter, authController.verifyOtpAndLogin);
router.post("/login", authLimiter, authController.loginWithPassword);
router.get("/demo-roles", authController.getDemoRoles);
router.post("/demo-login", authLimiter, authController.demoLogin);
router.post("/register", authLimiter, authController.register);
router.post("/register-shop", authLimiter, authController.registerShop);
router.post("/register-delivery", authLimiter, authController.registerDelivery);
router.post("/google", authLimiter, authController.loginWithGoogle);
router.post("/facebook", authLimiter, authController.loginWithFacebook);
router.get("/me", protect, authController.getMe);
router.post("/logout", authController.logout);

module.exports = router;
