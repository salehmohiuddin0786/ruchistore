const assert = require("assert");
const { calculateOrderPricing } = require("../services/pricingService");
const { validateTransition, ORDER_STATUSES } = require("../services/orderStateMachine");
const { toPaise, toRupees } = require("../utils/money");

console.log("🧪 Starting Automated Unit Tests...\n");

// --- TEST 1: Money Utility ---
console.log("Test 1: Money utility floating point precision");
assert.strictEqual(toPaise(0.1 + 0.2), 30, "0.1 + 0.2 should equal 30 paise");
assert.strictEqual(toRupees(150), 1.5, "150 paise should equal 1.5 rupees");
assert.strictEqual(toPaise(120.5), 12050);
console.log("✅ Passed: Money utility");

// --- TEST 2: Pure Pricing Calculation ---
console.log("\nTest 2: Server-authoritative Pricing Service");
const sampleItems = [
  {
    product: { id: 1, name: "Apple", price: 150.0, discount_price: 120.0 },
    quantity: 2,
  },
  {
    product: { id: 2, name: "Milk", price: 68.0, discount_price: 65.0 },
    quantity: 1,
  },
];
// Subtotal: (120 * 2) + 65 = 305
// Mrp: (150 * 2) + 68 = 368
// Product discount: 63
// Subtotal >= 299, so delivery fee = 0
// Taxable = 305. 5% GST = 15.25
// Total = 305 + 15.25 = 320.25
const pricing1 = calculateOrderPricing(sampleItems);
assert.strictEqual(pricing1.subtotal, 305.0);
assert.strictEqual(pricing1.productDiscount, 63.0);
assert.strictEqual(pricing1.deliveryFee, 0.0);
assert.strictEqual(pricing1.tax, 15.25);
assert.strictEqual(pricing1.totalAmount, 320.25);
console.log("✅ Passed: Subtotal, product discounts, free delivery threshold, and tax");

// --- TEST 3: Delivery fee rule evaluated AFTER discounts ---
console.log("\nTest 3: Delivery fee rule under threshold");
const smallCart = [
  {
    product: { id: 1, name: "Bread", price: 50.0, discount_price: 45.0 },
    quantity: 2,
  },
];
// Subtotal: 90 (< 299). Base delivery fee = 25
const pricingSmall = calculateOrderPricing(smallCart);
assert.strictEqual(pricingSmall.subtotal, 90.0);
assert.strictEqual(pricingSmall.deliveryFee, 25.0);
console.log("✅ Passed: Base delivery fee correctly applied when below threshold");

// --- TEST 4: Coupon Discount ---
console.log("\nTest 4: Coupon application");
const couponFixed = {
  id: 1,
  code: "SAVE50",
  discount_type: "FIXED",
  discount_value: 50.0,
  min_order_amount: 200.0,
  is_active: true,
};
const pricingWithCoupon = calculateOrderPricing(sampleItems, couponFixed);
// Subtotal: 305 - 50 = 255 taxable
// Taxable 255 < 299, so delivery fee 25 applies after discount!
// GST 5% on 255 = 12.75
// Total = 255 + 12.75 + 25 = 292.75
assert.strictEqual(pricingWithCoupon.couponDiscount, 50.0);
assert.strictEqual(pricingWithCoupon.taxable, 255.0);
assert.strictEqual(pricingWithCoupon.deliveryFee, 25.0);
assert.strictEqual(pricingWithCoupon.totalAmount, 292.75);
console.log("✅ Passed: Coupon discount & post-discount delivery fee calculation");

// --- TEST 5: Order State Machine ---
console.log("\nTest 5: Order State Machine legal transitions");
assert.strictEqual(validateTransition(ORDER_STATUSES.PLACED, ORDER_STATUSES.CONFIRMED, "SHOP_OWNER").valid, true);
assert.strictEqual(validateTransition(ORDER_STATUSES.CONFIRMED, ORDER_STATUSES.PACKING, "SHOP_OWNER").valid, true);
assert.strictEqual(validateTransition(ORDER_STATUSES.PACKING, ORDER_STATUSES.READY_FOR_PICKUP, "SHOP_OWNER").valid, true);
assert.strictEqual(validateTransition(ORDER_STATUSES.READY_FOR_PICKUP, ORDER_STATUSES.ASSIGNED, "SYSTEM").valid, true);
assert.strictEqual(validateTransition(ORDER_STATUSES.ASSIGNED, ORDER_STATUSES.PICKED_UP, "DELIVERY_PARTNER").valid, true);
assert.strictEqual(validateTransition(ORDER_STATUSES.PICKED_UP, ORDER_STATUSES.OUT_FOR_DELIVERY, "DELIVERY_PARTNER").valid, true);
assert.strictEqual(validateTransition(ORDER_STATUSES.OUT_FOR_DELIVERY, ORDER_STATUSES.DELIVERED, "DELIVERY_PARTNER").valid, true);
console.log("✅ Passed: Happy path forward transitions");

console.log("\nTest 6: Order State Machine illegal transitions & role restrictions");
// Illegal skip: PLACED directly to DELIVERED
const illegalTransition = validateTransition(ORDER_STATUSES.PLACED, ORDER_STATUSES.DELIVERED, "CUSTOMER");
assert.strictEqual(illegalTransition.valid, false);

// Role denial: CUSTOMER cannot mark order as DELIVERED
const unauthorizedRole = validateTransition(ORDER_STATUSES.OUT_FOR_DELIVERY, ORDER_STATUSES.DELIVERED, "CUSTOMER");
assert.strictEqual(unauthorizedRole.valid, false);

// Customer cannot cancel if order is already OUT_FOR_DELIVERY
const lateCancellation = validateTransition(ORDER_STATUSES.OUT_FOR_DELIVERY, ORDER_STATUSES.CANCELLED, "CUSTOMER");
assert.strictEqual(lateCancellation.valid, false);
console.log("✅ Passed: Illegal transition rejection & role protection");

// --- TEST 7: Razorpay Signature Fail-Closed Security ---
console.log("\nTest 7: Razorpay signature verification fails closed without valid secret");
const prevKeySecret = process.env.RAZORPAY_KEY_SECRET;
delete process.env.RAZORPAY_KEY_SECRET;
delete require.cache[require.resolve("../services/razorpayService")];
const unconfiguredRazorpay = require("../services/razorpayService");
assert.strictEqual(unconfiguredRazorpay.verifyPaymentSignature("order_1", "pay_1", "forged_sig"), false);

process.env.RAZORPAY_KEY_SECRET = "test_secret_12345";
delete require.cache[require.resolve("../services/razorpayService")];
const configuredRazorpay = require("../services/razorpayService");
const crypto = require("crypto");
const validSig = crypto.createHmac("sha256", "test_secret_12345").update("order_1|pay_1").digest("hex");
assert.strictEqual(configuredRazorpay.verifyPaymentSignature("order_1", "pay_1", validSig), true);
assert.strictEqual(configuredRazorpay.verifyPaymentSignature("order_1", "pay_1", "bad_sig"), false);
if (prevKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
else process.env.RAZORPAY_KEY_SECRET = prevKeySecret;
console.log("✅ Passed: Payment signature fail-closed & HMAC verification");

// --- TEST 8: Razorpay Webhook Rejects Missing/Invalid Signature ---
console.log("\nTest 8: Razorpay webhook fails closed on missing or invalid signature");
(async () => {
  const { handleWebhook } = require("../controllers/payment.controller");
  const prevWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_123";

  const makeMockRes = () => {
    const out = { statusCode: 200, body: null };
    out.status = (code) => {
      out.statusCode = code;
      return out;
    };
    out.json = (data) => {
      out.body = data;
      return out;
    };
    return out;
  };

  const resMissing = makeMockRes();
  await handleWebhook({ headers: {}, body: { event: "payment.captured" } }, resMissing, () => {});
  assert.strictEqual(resMissing.statusCode, 400);

  const resInvalid = makeMockRes();
  await handleWebhook(
    {
      headers: { "x-razorpay-signature": "invalid_hex" },
      body: { event: "payment.captured" },
      rawBody: Buffer.from('{"event":"payment.captured"}'),
    },
    resInvalid,
    () => {}
  );
  assert.strictEqual(resInvalid.statusCode, 400);

  if (prevWebhookSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
  else process.env.RAZORPAY_WEBHOOK_SECRET = prevWebhookSecret;
  console.log("✅ Passed: Webhook rejects missing and invalid signatures");

  // --- TEST 9: Phase 3 Wholesale Pricing Service (MOQ, Slabs, Overrides, GST) ---
  console.log("\nTest 9: Wholesale Pricing Service (MOQ, Price Tiers, Shop Override)");
  const { resolveWholesaleUnitPrice, calculateWholesaleOrderPricing } = require("../services/wholesalePricingService");
  assert.throws(
    () =>
      resolveWholesaleUnitPrice({
        wholesalePrice: { base_wholesale_price: 100, moq: 10 },
        quantity: 5,
      }),
    /Minimum order quantity/
  );
  const tierResolved = resolveWholesaleUnitPrice({
    wholesalePrice: { base_wholesale_price: 100, moq: 5 },
    tiers: [
      { min_qty: 10, max_qty: 49, unit_price: 90 },
      { min_qty: 50, max_qty: null, unit_price: 80 },
    ],
    quantity: 20,
  });
  assert.strictEqual(tierResolved.unitPrice, 90);
  assert.strictEqual(tierResolved.appliedRule, "PRICE_TIER");

  const overrideResolved = resolveWholesaleUnitPrice({
    wholesalePrice: { base_wholesale_price: 100, moq: 5 },
    tiers: [{ min_qty: 10, max_qty: null, unit_price: 90 }],
    override: { negotiated_price: 75, is_active: true },
    quantity: 20,
  });
  assert.strictEqual(overrideResolved.unitPrice, 75);
  assert.strictEqual(overrideResolved.appliedRule, "SHOP_OVERRIDE");

  const poPricing = calculateWholesaleOrderPricing(
    [
      {
        productId: 1,
        name: "Bulk Rice 25kg",
        quantity: 10,
        wholesalePrice: { base_wholesale_price: 1000, moq: 5 },
        tiers: [{ min_qty: 10, max_qty: null, unit_price: 950 }],
        gstRate: 5,
      },
    ],
    { bulkDiscountPercent: 10, shippingCharge: 150, minOrderValue: 5000 }
  );
  // 10 * 950 = 9500; 10% bulk discount = 950 -> taxable 8550; 5% GST = 427.50; + 150 shipping = 9127.50
  assert.strictEqual(poPricing.subtotal, 9500);
  assert.strictEqual(poPricing.bulkDiscount, 950);
  assert.strictEqual(poPricing.taxAmount, 427.5);
  assert.strictEqual(poPricing.totalAmount, 9127.5);
  console.log("✅ Passed: Wholesale pricing MOQ, tiers, override, and GST");

  // --- TEST 10: Phase 3 Multi-Source Inventory Allocation ---
  console.log("\nTest 10: Multi-source inventory available_qty & split allocation");
  const { getAvailableQty, planMultiSourceAllocation } = require("../services/inventoryService");
  assert.strictEqual(getAvailableQty({ physical_qty: 20, reserved_qty: 4, damaged_qty: 3 }), 13);
  const plan = planMultiSourceAllocation(
    [
      { id: 101, stock_source: "RUCHI_SUPPLIED", physical_qty: 10, reserved_qty: 2, damaged_qty: 0, purchase_cost: 42 },
      { id: 102, stock_source: "SHOP_OWNED", physical_qty: 6, reserved_qty: 1, damaged_qty: 1, purchase_cost: 40 },
    ],
    7
  );
  assert.strictEqual(plan.primarySource, "MIXED");
  assert.strictEqual(plan.totalAllocated, 7);
  assert.strictEqual(plan.allocations[0].stockSource, "SHOP_OWNED");
  assert.strictEqual(plan.allocations[0].quantity, 4);
  assert.strictEqual(plan.allocations[1].stockSource, "RUCHI_SUPPLIED");
  assert.strictEqual(plan.allocations[1].quantity, 3);
  console.log("✅ Passed: Multi-source inventory available_qty & split allocation");

  // --- TEST 11: Phase 5 B2B Order State Machine (18 Statuses & Role Guards) ---
  console.log("\nTest 11: B2B Purchase Order State Machine (Delivery, Pickup & Role Guards)");
  const { B2B_STATUSES, validateB2BTransition } = require("../services/b2bOrderStateMachine");
  assert.strictEqual(Object.keys(B2B_STATUSES).length, 18);
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.SUBMITTED, B2B_STATUSES.CONFIRMED, "ADMIN").valid, true);
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.CONFIRMED, B2B_STATUSES.PICKING, "WAREHOUSE_STAFF").valid, true);
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.PICKING, B2B_STATUSES.PACKED, "WAREHOUSE_STAFF").valid, true);
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.PACKED, B2B_STATUSES.READY_FOR_DISPATCH, "WAREHOUSE_STAFF").valid, true);
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.READY_FOR_DISPATCH, B2B_STATUSES.IN_TRANSIT, "WAREHOUSE_STAFF").valid, true);
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.IN_TRANSIT, B2B_STATUSES.DELIVERED, "WAREHOUSE_STAFF").valid, true);
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.DELIVERED, B2B_STATUSES.COMPLETED, "SHOP_OWNER").valid, true);

  // Pickup path
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.PACKED, B2B_STATUSES.READY_FOR_PICKUP, "WAREHOUSE_STAFF").valid, true);
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.READY_FOR_PICKUP, B2B_STATUSES.COLLECTED, "WAREHOUSE_STAFF").valid, true);
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.COLLECTED, B2B_STATUSES.COMPLETED, "SHOP_OWNER").valid, true);

  // Role & transition guards
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.SUBMITTED, B2B_STATUSES.CONFIRMED, "SHOP_OWNER").valid, false);
  assert.strictEqual(validateB2BTransition(B2B_STATUSES.SUBMITTED, B2B_STATUSES.DELIVERED, "ADMIN").valid, false);
  console.log("✅ Passed: B2B PO state machine transitions & role guards");

  // --- TEST 12: Phase 7 P&L Separation (Gross Sales != Net Profit) ---
  console.log("\nTest 12: Finance P&L calculation (Gross Sales vs COGS vs Net Profit)");
  const { computePnlMetrics } = require("../controllers/finance.controller");
  const pnl = computePnlMetrics({
    b2cOrders: [
      {
        subtotal: 1000,
        discount: 50,
        tax: 47.5,
        shop: { commission_percentage: 10 },
        items: [{ quantity: 2, cost_price: 300 }],
      },
    ],
    b2bOrders: [{ subtotal: 2000, bulk_discount: 100, tax_amount: 95 }],
    refunds: [{ amount: 150 }],
    deliveryEarnings: [{ amount: 80 }],
  });
  // Total gross = 3000; discounts = 150; refunds = 150 -> netSales = 2700
  // COGS = 600 -> grossMargin = 2100; deliveryExpenses = 80 -> netProfit = 2020
  assert.strictEqual(pnl.totalGrossSales, 3000);
  assert.strictEqual(pnl.totalDiscounts, 150);
  assert.strictEqual(pnl.totalRefunds, 150);
  assert.strictEqual(pnl.netSales, 2700);
  assert.strictEqual(pnl.cogs, 600);
  assert.strictEqual(pnl.platformCommissions, 100);
  assert.strictEqual(pnl.deliveryExpenses, 80);
  assert.strictEqual(pnl.grossMargin, 2100);
  assert.strictEqual(pnl.netProfit, 2020);
  console.log("✅ Passed: P&L separates Gross Sales, Discounts, Refunds, COGS, Commissions, and Net Profit");

  // --- TEST 13: Phase 9 RBAC Role Isolation Guards ---
  console.log("\nTest 13: Security RBAC role isolation (B2C vs B2B vs Warehouse vs Admin)");
  const { authorize } = require("../middleware/auth.middleware");
  const checkAuthorize = (allowedRoles, userRole) => {
    let passed = false;
    let errCode = null;
    authorize(...allowedRoles)({ user: { role: userRole } }, {}, (err) => {
      if (!err) passed = true;
      else errCode = err.statusCode;
    });
    return { passed, errCode };
  };
  assert.strictEqual(checkAuthorize(["SHOP_OWNER", "ADMIN"], "CUSTOMER").errCode, 403);
  assert.strictEqual(checkAuthorize(["WAREHOUSE_STAFF", "ADMIN"], "DELIVERY_PARTNER").errCode, 403);
  assert.strictEqual(checkAuthorize(["WAREHOUSE_STAFF", "ADMIN"], "SHOP_OWNER").errCode, 403);
  assert.strictEqual(checkAuthorize(["ADMIN"], "CUSTOMER").errCode, 403);
  assert.strictEqual(checkAuthorize(["SHOP_OWNER", "ADMIN"], "SHOP_OWNER").passed, true);
  assert.strictEqual(checkAuthorize(["WAREHOUSE_STAFF", "ADMIN"], "WAREHOUSE_STAFF").passed, true);
  console.log("✅ Passed: Strict role isolation across Customer, Shop Owner, Delivery, Warehouse, and Admin");

  // --- TEST 14: WMS Expired & Quarantined Stock Exclusion ---
  console.log("\nTest 14: WMS available_qty excludes damaged, quarantined, and expired stock");
  const { getAvailableQty: wmsAvail } = require("../services/inventoryService");
  assert.strictEqual(wmsAvail({ physical_qty: 50, reserved_qty: 10, damaged_qty: 5, quarantined_qty: 7 }), 28);
  assert.strictEqual(
    wmsAvail({ physical_qty: 50, reserved_qty: 0, damaged_qty: 0, quarantined_qty: 0, expiry_date: "2020-01-01" }),
    0
  );
  console.log("✅ Passed: Damaged, quarantined, and expired stock excluded from sellable availability");

  // --- TEST 15: Finance ERP Double-Entry Journal Balance Enforcement ---
  console.log("\nTest 15: Finance ERP Double-Entry validation (Total Debit === Total Credit)");
  const { validateBalancedLines } = require("../services/financeErpService");
  const balanced = validateBalancedLines([
    { coaAccountId: 1, debitPaise: 50000, creditPaise: 0 },
    { coaAccountId: 2, debitPaise: 0, creditPaise: 50000 },
  ]);
  assert.strictEqual(balanced.totalDebitPaise, 50000);
  assert.strictEqual(balanced.totalCreditPaise, 50000);
  assert.throws(
    () =>
      validateBalancedLines([
        { coaAccountId: 1, debitPaise: 50000, creditPaise: 0 },
        { coaAccountId: 2, debitPaise: 0, creditPaise: 49900 },
      ]),
    /Unbalanced journal entry/
  );
  console.log("✅ Passed: Double-entry validator enforces Total Debit === Total Credit in integer paise");

  console.log("\n🎉 ALL UNIT TESTS PASSED SUCCESSFULLY!\n");
  process.exit(0);
})();
