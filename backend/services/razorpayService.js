const crypto = require("crypto");
let Razorpay;
try {
  Razorpay = require("razorpay");
} catch (e) {
  Razorpay = null;
}

const keyId = process.env.RAZORPAY_KEY_ID || "";
const keySecret = process.env.RAZORPAY_KEY_SECRET || "";

let instance = null;
if (Razorpay && keyId && keySecret && !keyId.includes("placeholder")) {
  instance = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

/**
 * Creates Razorpay Order
 * @param {number} amountPaise
 * @param {string} receipt
 * @returns {Promise<Object>}
 */
const createRazorpayOrder = async (amountPaise, receipt) => {
  if (!instance) {
    // Return mock order for testing/development if keys aren't configured
    return {
      id: `order_mock_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      amount: amountPaise,
      currency: "INR",
      receipt,
      status: "created",
      is_mock: true,
    };
  }

  const options = {
    amount: amountPaise,
    currency: "INR",
    receipt,
  };

  return await instance.orders.create(options);
};

/**
 * Verifies Razorpay Payment Signature
 */
const verifyPaymentSignature = (orderId, paymentId, signature) => {
  if (!orderId || !paymentId || !signature || typeof signature !== "string") {
    return false;
  }

  if (!keySecret || keySecret.includes("placeholder")) {
    if (process.env.NODE_ENV !== "production" && process.env.ALLOW_MOCK_PAYMENTS === "true") {
      return true;
    }
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const sigBuf = Buffer.from(signature, "utf8");
  if (expectedBuf.length !== sigBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
};

/**
 * Initiates a Razorpay Refund for a captured payment
 * @param {string} paymentId
 * @param {number} amountPaise
 * @param {Object} notes
 */
const createRazorpayRefund = async (paymentId, amountPaise, notes = {}) => {
  if (!instance) {
    throw new Error("Razorpay gateway is not configured for live refunds");
  }
  return await instance.payments.refund(paymentId, {
    amount: amountPaise,
    notes,
  });
};

module.exports = {
  createRazorpayOrder,
  verifyPaymentSignature,
  createRazorpayRefund,
  isRazorpayConfigured: !!instance,
};
