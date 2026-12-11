const { sequelize } = require("../config/db");

/* =========================================================================
 * RUCHI STORE - SEQUELIZE MODELS & ALIAS REGISTRY
 *
 * All models and associations for the quick-commerce platform are unified here.
 * Aliases are strictly unique to eliminate any possibility of collision:
 *
 * User -> Address             : as: 'addresses'
 * Address -> User             : as: 'user'
 * User -> Shop (owner)        : as: 'ownedShops'
 * Shop -> User (owner)        : as: 'owner'
 * User -> Order (customer)    : as: 'orders'
 * Order -> User (customer)    : as: 'customer'
 * User -> DeliveryPartner     : as: 'deliveryProfile'
 * DeliveryPartner -> User     : as: 'user'
 * User -> Cart                : as: 'cart'
 * Cart -> User                : as: 'user'
 * User -> FavoriteShop        : as: 'favoriteShops'
 * User -> FavoriteProduct     : as: 'favoriteProducts'
 * User -> Notification        : as: 'notifications'
 *
 * Shop -> Product             : as: 'products'
 * Product -> Shop             : as: 'shop'
 * Shop -> ShopDocument        : as: 'documents'
 * Shop -> Order               : as: 'orders'
 * Order -> Shop               : as: 'shop'
 * Shop -> Review              : as: 'reviews'
 * Shop -> Coupon              : as: 'coupons'
 *
 * Category -> Product         : as: 'products'
 * Product -> Category         : as: 'category'
 * Product -> ProductVariant   : as: 'variants'
 * Product -> Inventory        : as: 'inventory'
 * Product -> ProductReview    : as: 'reviews'
 * Product -> OrderItem        : as: 'orderItems'
 * Product -> CartItem         : as: 'cartItems'
 *
 * Cart -> Shop                : as: 'shop'
 * Cart -> CartItem            : as: 'items'
 * CartItem -> Cart            : as: 'cart'
 * CartItem -> Product         : as: 'product'
 *
 * Order -> OrderItem          : as: 'items'
 * OrderItem -> Order          : as: 'order'
 * Order -> DeliveryPartner    : as: 'deliveryPartner'
 * DeliveryPartner -> Order    : as: 'assignedOrders'
 * Order -> Address            : as: 'deliveryAddress'
 * Order -> Coupon             : as: 'coupon'
 * Order -> OrderStatusHistory : as: 'statusHistory'
 * Order -> Payment            : as: 'payment'
 * Order -> DeliveryEarning    : as: 'deliveryEarning'
 * Order -> DeliveryAssignment : as: 'assignments'
 *
 * DeliveryPartner -> Assignment: as: 'assignments'
 * Assignment -> DeliveryPartner: as: 'deliveryPartner'
 *
 * Payment -> Refund           : as: 'refunds'
 * SupportTicket -> SupportMsg : as: 'messages'
 * ========================================================================= */

const User = require("./User")(sequelize);
const Address = require("./Address")(sequelize);
const Shop = require("./Shop")(sequelize);
const ShopDocument = require("./ShopDocument")(sequelize);
const Category = require("./Category")(sequelize);
const Product = require("./Product")(sequelize);
const ProductVariant = require("./ProductVariant")(sequelize);
const Inventory = require("./Inventory")(sequelize);
const InventoryTransaction = require("./InventoryTransaction")(sequelize);
const Cart = require("./Cart")(sequelize);
const CartItem = require("./CartItem")(sequelize);
const Order = require("./Order")(sequelize);
const OrderItem = require("./OrderItem")(sequelize);
const OrderStatusHistory = require("./OrderStatusHistory")(sequelize);
const DeliveryPartner = require("./DeliveryPartner")(sequelize);
const DeliveryAssignment = require("./DeliveryAssignment")(sequelize);
const DeliveryLocation = require("./DeliveryLocation")(sequelize);
const DeliveryEarning = require("./DeliveryEarning")(sequelize);
const Coupon = require("./Coupon")(sequelize);
const CouponUsage = require("./CouponUsage")(sequelize);
const Payment = require("./Payment")(sequelize);
const Refund = require("./Refund")(sequelize);
const ShopPayout = require("./ShopPayout")(sequelize);
const Review = require("./Review")(sequelize);
const ProductReview = require("./ProductReview")(sequelize);
const FavoriteShop = require("./FavoriteShop")(sequelize);
const FavoriteProduct = require("./FavoriteProduct")(sequelize);
const Notification = require("./Notification")(sequelize);
const DeviceToken = require("./DeviceToken")(sequelize);
const Banner = require("./Banner")(sequelize);
const Offer = require("./Offer")(sequelize);
const SupportTicket = require("./SupportTicket")(sequelize);
const SupportMessage = require("./SupportMessage")(sequelize);
const OtpCode = require("./OtpCode")(sequelize);
const Warehouse = require("./Warehouse")(sequelize);
const InventoryBalance = require("./InventoryBalance")(sequelize);
const StockMovement = require("./StockMovement")(sequelize);
const OrderItemAllocation = require("./OrderItemAllocation")(sequelize);
const WholesalePrice = require("./WholesalePrice")(sequelize);
const PriceTier = require("./PriceTier")(sequelize);
const ShopPricingOverride = require("./ShopPricingOverride")(sequelize);
const B2BCart = require("./B2BCart")(sequelize);
const B2BCartItem = require("./B2BCartItem")(sequelize);
const PurchaseOrder = require("./PurchaseOrder")(sequelize);
const PurchaseOrderItem = require("./PurchaseOrderItem")(sequelize);
const PurchaseOrderStatusHistory = require("./PurchaseOrderStatusHistory")(sequelize);
const Supplier = require("./Supplier")(sequelize);
const SupplierPurchaseOrder = require("./SupplierPurchaseOrder")(sequelize);
const GoodsReceipt = require("./GoodsReceipt")(sequelize);
const GoodsReceiptItem = require("./GoodsReceiptItem")(sequelize);
const B2BDelivery = require("./B2BDelivery")(sequelize);
const Invoice = require("./Invoice")(sequelize);
const CreditAccount = require("./CreditAccount")(sequelize);
const CreditTransaction = require("./CreditTransaction")(sequelize);
const AuditLog = require("./AuditLog")(sequelize);
const WarehouseLocation = require("./WarehouseLocation")(sequelize);
const StockAdjustmentRequest = require("./StockAdjustmentRequest")(sequelize);
const WarehousePackage = require("./WarehousePackage")(sequelize);
const WarehouseTask = require("./WarehouseTask")(sequelize);
const ChartOfAccount = require("./ChartOfAccount")(sequelize);
const FinanceAccount = require("./FinanceAccount")(sequelize);
const FinanceTransaction = require("./FinanceTransaction")(sequelize);
const JournalEntry = require("./JournalEntry")(sequelize);
const JournalEntryLine = require("./JournalEntryLine")(sequelize);
const FiscalPeriod = require("./FiscalPeriod")(sequelize);
const FinanceBudget = require("./FinanceBudget")(sequelize);
const BankReconciliationItem = require("./BankReconciliationItem")(sequelize);
const ShopStaff = require("./ShopStaff")(sequelize);
const IntegrationEvent = require("./IntegrationEvent")(sequelize);
const StockTransfer = require("./StockTransfer")(sequelize);
const StockTransferItem = require("./StockTransferItem")(sequelize);
const ReturnInspection = require("./ReturnInspection")(sequelize);

/* ================= ASSOCIATIONS DEFINITIONS ================= */
const initAssociations = () => {
  /* ---------- USER ---------- */
  User.hasMany(Address, { foreignKey: "user_id", as: "addresses" });
  Address.belongsTo(User, { foreignKey: "user_id", as: "user" });

  User.hasMany(Shop, { foreignKey: "owner_id", as: "ownedShops" });
  Shop.belongsTo(User, { foreignKey: "owner_id", as: "owner" });

  User.hasMany(Order, { foreignKey: "user_id", as: "orders" });
  Order.belongsTo(User, { foreignKey: "user_id", as: "customer" });

  User.hasOne(DeliveryPartner, { foreignKey: "user_id", as: "deliveryProfile" });
  DeliveryPartner.belongsTo(User, { foreignKey: "user_id", as: "user" });

  User.hasOne(Cart, { foreignKey: "user_id", as: "cart" });
  Cart.belongsTo(User, { foreignKey: "user_id", as: "user" });

  User.hasMany(Review, { foreignKey: "user_id", as: "shopReviews" });
  Review.belongsTo(User, { foreignKey: "user_id", as: "user" });

  User.hasMany(ProductReview, { foreignKey: "user_id", as: "productReviews" });
  ProductReview.belongsTo(User, { foreignKey: "user_id", as: "user" });

  User.hasMany(FavoriteShop, { foreignKey: "user_id", as: "favoriteShops" });
  FavoriteShop.belongsTo(User, { foreignKey: "user_id", as: "user" });

  User.hasMany(FavoriteProduct, { foreignKey: "user_id", as: "favoriteProducts" });
  FavoriteProduct.belongsTo(User, { foreignKey: "user_id", as: "user" });

  User.hasMany(Notification, { foreignKey: "user_id", as: "notifications" });
  Notification.belongsTo(User, { foreignKey: "user_id", as: "user" });

  User.hasMany(DeviceToken, { foreignKey: "user_id", as: "deviceTokens" });
  DeviceToken.belongsTo(User, { foreignKey: "user_id", as: "user" });

  /* ---------- SHOP ---------- */
  Shop.hasMany(Product, { foreignKey: "shop_id", as: "products" });
  Product.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });

  Shop.hasMany(ShopDocument, { foreignKey: "shop_id", as: "documents" });
  ShopDocument.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });

  Shop.hasMany(Order, { foreignKey: "shop_id", as: "orders" });
  Order.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });

  Shop.hasMany(Review, { foreignKey: "shop_id", as: "reviews" });
  Review.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });

  Shop.hasMany(Coupon, { foreignKey: "shop_id", as: "coupons" });
  Coupon.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });

  Shop.hasMany(FavoriteShop, { foreignKey: "shop_id", as: "favoritedBy" });
  FavoriteShop.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });

  /* ---------- CATEGORY ---------- */
  Category.hasMany(Product, { foreignKey: "category_id", as: "products" });
  Product.belongsTo(Category, { foreignKey: "category_id", as: "category" });

  /* ---------- PRODUCT ---------- */
  Product.hasMany(ProductVariant, { foreignKey: "product_id", as: "variants" });
  ProductVariant.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  Product.hasOne(Inventory, { foreignKey: "product_id", as: "inventory" });
  Inventory.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  Product.hasMany(InventoryTransaction, { foreignKey: "product_id", as: "inventoryTransactions" });
  InventoryTransaction.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  Product.hasMany(ProductReview, { foreignKey: "product_id", as: "reviews" });
  ProductReview.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  Product.hasMany(OrderItem, { foreignKey: "product_id", as: "orderItems" });
  OrderItem.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  Product.hasMany(FavoriteProduct, { foreignKey: "product_id", as: "favoritedBy" });
  FavoriteProduct.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  /* ---------- CART ---------- */
  Cart.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });

  Cart.hasMany(CartItem, { foreignKey: "cart_id", as: "items" });
  CartItem.belongsTo(Cart, { foreignKey: "cart_id", as: "cart" });

  CartItem.belongsTo(Product, { foreignKey: "product_id", as: "product" });
  Product.hasMany(CartItem, { foreignKey: "product_id", as: "cartItems" });

  /* ---------- ORDER ---------- */
  Order.hasMany(OrderItem, { foreignKey: "order_id", as: "items" });
  OrderItem.belongsTo(Order, { foreignKey: "order_id", as: "order" });

  Order.belongsTo(DeliveryPartner, { foreignKey: "delivery_partner_id", as: "deliveryPartner" });
  DeliveryPartner.hasMany(Order, { foreignKey: "delivery_partner_id", as: "assignedOrders" });

  Order.belongsTo(Address, { foreignKey: "address_id", as: "deliveryAddress" });
  Order.belongsTo(Coupon, { foreignKey: "coupon_id", as: "coupon" });

  Order.hasMany(OrderStatusHistory, { foreignKey: "order_id", as: "statusHistory" });
  OrderStatusHistory.belongsTo(Order, { foreignKey: "order_id", as: "order" });

  Order.hasOne(Payment, { foreignKey: "order_id", as: "payment" });
  Payment.belongsTo(Order, { foreignKey: "order_id", as: "order" });

  Order.hasOne(DeliveryEarning, { foreignKey: "order_id", as: "deliveryEarning" });
  DeliveryEarning.belongsTo(Order, { foreignKey: "order_id", as: "order" });

  Order.hasMany(DeliveryAssignment, { foreignKey: "order_id", as: "assignments" });
  DeliveryAssignment.belongsTo(Order, { foreignKey: "order_id", as: "order" });

  /* ---------- DELIVERY ASSIGNMENTS & EARNINGS ---------- */
  DeliveryPartner.hasMany(DeliveryAssignment, { foreignKey: "delivery_partner_id", as: "assignments" });
  DeliveryAssignment.belongsTo(DeliveryPartner, { foreignKey: "delivery_partner_id", as: "deliveryPartner" });

  DeliveryPartner.hasMany(DeliveryLocation, { foreignKey: "delivery_partner_id", as: "locationLogs" });
  DeliveryLocation.belongsTo(DeliveryPartner, { foreignKey: "delivery_partner_id", as: "deliveryPartner" });

  DeliveryPartner.hasMany(DeliveryEarning, { foreignKey: "delivery_partner_id", as: "earnings" });
  DeliveryEarning.belongsTo(DeliveryPartner, { foreignKey: "delivery_partner_id", as: "deliveryPartner" });

  /* ---------- COUPONS ---------- */
  Coupon.hasMany(CouponUsage, { foreignKey: "coupon_id", as: "usages" });
  CouponUsage.belongsTo(Coupon, { foreignKey: "coupon_id", as: "coupon" });

  /* ---------- PAYMENTS & REFUNDS ---------- */
  Payment.hasMany(Refund, { foreignKey: "payment_id", as: "refunds" });
  Refund.belongsTo(Payment, { foreignKey: "payment_id", as: "payment" });
  Shop.hasMany(ShopPayout, { foreignKey: "shop_id", as: "payouts" });
  ShopPayout.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });

  /* ---------- SUPPORT ---------- */
  SupportTicket.hasMany(SupportMessage, { foreignKey: "ticket_id", as: "messages" });
  SupportMessage.belongsTo(SupportTicket, { foreignKey: "ticket_id", as: "ticket" });
  SupportTicket.belongsTo(User, { foreignKey: "user_id", as: "user" });
  SupportTicket.belongsTo(Order, { foreignKey: "order_id", as: "order" });

  /* ---------- PHASE 3: CENTRALIZED INVENTORY & WHOLESALE PRICING ---------- */
  Warehouse.belongsTo(User, { foreignKey: "manager_user_id", as: "manager" });
  Warehouse.hasMany(InventoryBalance, { foreignKey: "warehouse_id", as: "inventoryBalances" });
  InventoryBalance.belongsTo(Warehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  InventoryBalance.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });
  InventoryBalance.belongsTo(Product, { foreignKey: "product_id", as: "product" });
  Product.hasMany(InventoryBalance, { foreignKey: "product_id", as: "inventoryBalances" });

  InventoryBalance.hasMany(StockMovement, { foreignKey: "balance_id", as: "movements" });
  StockMovement.belongsTo(InventoryBalance, { foreignKey: "balance_id", as: "balance" });
  StockMovement.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  OrderItem.hasMany(OrderItemAllocation, { foreignKey: "order_item_id", as: "allocations" });
  OrderItemAllocation.belongsTo(OrderItem, { foreignKey: "order_item_id", as: "orderItem" });
  OrderItemAllocation.belongsTo(InventoryBalance, { foreignKey: "balance_id", as: "balance" });

  Product.hasOne(WholesalePrice, { foreignKey: "product_id", as: "wholesalePrice" });
  WholesalePrice.belongsTo(Product, { foreignKey: "product_id", as: "product" });
  WholesalePrice.hasMany(PriceTier, { foreignKey: "wholesale_price_id", as: "tiers" });
  PriceTier.belongsTo(WholesalePrice, { foreignKey: "wholesale_price_id", as: "wholesalePrice" });

  Shop.hasMany(ShopPricingOverride, { foreignKey: "shop_id", as: "pricingOverrides" });
  ShopPricingOverride.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });
  ShopPricingOverride.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  /* ---------- PHASE 5: B2B WHOLESALE & PURCHASE ORDERS ---------- */
  Shop.hasOne(B2BCart, { foreignKey: "shop_id", as: "b2bCart" });
  B2BCart.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });
  B2BCart.hasMany(B2BCartItem, { foreignKey: "cart_id", as: "items" });
  B2BCartItem.belongsTo(B2BCart, { foreignKey: "cart_id", as: "cart" });
  B2BCartItem.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  Shop.hasMany(PurchaseOrder, { foreignKey: "shop_id", as: "purchaseOrders" });
  PurchaseOrder.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });
  PurchaseOrder.belongsTo(Warehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  PurchaseOrder.hasMany(PurchaseOrderItem, { foreignKey: "purchase_order_id", as: "items" });
  PurchaseOrderItem.belongsTo(PurchaseOrder, { foreignKey: "purchase_order_id", as: "purchaseOrder" });
  PurchaseOrderItem.belongsTo(Product, { foreignKey: "product_id", as: "product" });
  PurchaseOrder.hasMany(PurchaseOrderStatusHistory, { foreignKey: "purchase_order_id", as: "statusHistory" });
  PurchaseOrderStatusHistory.belongsTo(PurchaseOrder, { foreignKey: "purchase_order_id", as: "purchaseOrder" });

  /* ---------- PHASE 6: WAREHOUSE, SUPPLIERS & B2B DISPATCH ---------- */
  Supplier.hasMany(SupplierPurchaseOrder, { foreignKey: "supplier_id", as: "supplierOrders" });
  SupplierPurchaseOrder.belongsTo(Supplier, { foreignKey: "supplier_id", as: "supplier" });
  SupplierPurchaseOrder.belongsTo(Warehouse, { foreignKey: "warehouse_id", as: "warehouse" });

  GoodsReceipt.belongsTo(Warehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  GoodsReceipt.belongsTo(Supplier, { foreignKey: "supplier_id", as: "supplier" });
  GoodsReceipt.hasMany(GoodsReceiptItem, { foreignKey: "goods_receipt_id", as: "items" });
  GoodsReceiptItem.belongsTo(GoodsReceipt, { foreignKey: "goods_receipt_id", as: "goodsReceipt" });
  GoodsReceiptItem.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  PurchaseOrder.hasOne(B2BDelivery, { foreignKey: "purchase_order_id", as: "b2bDelivery" });
  B2BDelivery.belongsTo(PurchaseOrder, { foreignKey: "purchase_order_id", as: "purchaseOrder" });
  B2BDelivery.belongsTo(Warehouse, { foreignKey: "warehouse_id", as: "warehouse" });

  /* ---------- PHASE 7: FINANCE, INVOICES, CREDIT & AUDIT ---------- */
  Invoice.belongsTo(Order, { foreignKey: "order_id", as: "order" });
  Invoice.belongsTo(PurchaseOrder, { foreignKey: "purchase_order_id", as: "purchaseOrder" });
  Invoice.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });

  Shop.hasOne(CreditAccount, { foreignKey: "shop_id", as: "creditAccount" });
  CreditAccount.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });
  CreditAccount.hasMany(CreditTransaction, { foreignKey: "credit_account_id", as: "transactions" });
  CreditTransaction.belongsTo(CreditAccount, { foreignKey: "credit_account_id", as: "creditAccount" });

  /* ---------- WMS CENTRAL WAREHOUSE EXTENSIONS ---------- */
  Warehouse.hasMany(WarehouseLocation, { foreignKey: "warehouse_id", as: "locations" });
  WarehouseLocation.belongsTo(Warehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WarehouseLocation.hasMany(InventoryBalance, { foreignKey: "location_id", as: "balances" });
  InventoryBalance.belongsTo(WarehouseLocation, { foreignKey: "location_id", as: "location" });

  StockAdjustmentRequest.belongsTo(InventoryBalance, { foreignKey: "balance_id", as: "balance" });
  StockAdjustmentRequest.belongsTo(Product, { foreignKey: "product_id", as: "product" });
  StockAdjustmentRequest.belongsTo(User, { foreignKey: "requested_by_id", as: "requestedBy" });
  StockAdjustmentRequest.belongsTo(User, { foreignKey: "reviewed_by_id", as: "reviewedBy" });

  PurchaseOrder.hasMany(WarehousePackage, { foreignKey: "purchase_order_id", as: "packages" });
  WarehousePackage.belongsTo(PurchaseOrder, { foreignKey: "purchase_order_id", as: "purchaseOrder" });
  WarehousePackage.belongsTo(User, { foreignKey: "packed_by_id", as: "packedBy" });

  Warehouse.hasMany(WarehouseTask, { foreignKey: "warehouse_id", as: "tasks" });
  WarehouseTask.belongsTo(Warehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WarehouseTask.belongsTo(User, { foreignKey: "assigned_to_id", as: "assignedTo" });
  WarehouseTask.belongsTo(User, { foreignKey: "assigned_by_id", as: "assignedBy" });

  PurchaseOrder.hasMany(ReturnInspection, { foreignKey: "purchase_order_id", as: "returnInspections" });
  ReturnInspection.belongsTo(PurchaseOrder, { foreignKey: "purchase_order_id", as: "purchaseOrder" });
  ReturnInspection.belongsTo(Product, { foreignKey: "product_id", as: "product" });
  ReturnInspection.belongsTo(User, { foreignKey: "inspector_id", as: "inspector" });

  // Finance ERP Associations
  ChartOfAccount.hasMany(FinanceAccount, { foreignKey: "coa_account_id", as: "financeAccounts" });
  FinanceAccount.belongsTo(ChartOfAccount, { foreignKey: "coa_account_id", as: "coaAccount" });

  FinanceTransaction.belongsTo(FinanceAccount, { foreignKey: "source_account_id", as: "sourceAccount" });
  FinanceTransaction.belongsTo(FinanceAccount, { foreignKey: "destination_account_id", as: "destinationAccount" });
  FinanceTransaction.belongsTo(User, { foreignKey: "created_by_id", as: "createdBy" });
  FinanceTransaction.belongsTo(User, { foreignKey: "approved_by_id", as: "approvedBy" });

  JournalEntry.hasMany(JournalEntryLine, { foreignKey: "journal_entry_id", as: "lines" });
  JournalEntryLine.belongsTo(JournalEntry, { foreignKey: "journal_entry_id", as: "journalEntry" });
  ChartOfAccount.hasMany(JournalEntryLine, { foreignKey: "coa_account_id", as: "journalLines" });
  JournalEntryLine.belongsTo(ChartOfAccount, { foreignKey: "coa_account_id", as: "account" });
  JournalEntry.belongsTo(FiscalPeriod, { foreignKey: "fiscal_period_id", as: "fiscalPeriod" });

  BankReconciliationItem.belongsTo(FinanceAccount, { foreignKey: "finance_account_id", as: "financeAccount" });
  BankReconciliationItem.belongsTo(FinanceTransaction, { foreignKey: "matched_transaction_id", as: "matchedTransaction" });

  Shop.hasMany(ShopStaff, { foreignKey: "shop_id", as: "staffMembers" });
  ShopStaff.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });

  // Stock Transfers (Warehouse -> Delivery -> Shop)
  StockTransfer.hasMany(StockTransferItem, { foreignKey: "stock_transfer_id", as: "items" });
  StockTransferItem.belongsTo(StockTransfer, { foreignKey: "stock_transfer_id", as: "transfer" });
  StockTransferItem.belongsTo(Product, { foreignKey: "product_id", as: "product" });
  StockTransfer.belongsTo(Warehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  StockTransfer.belongsTo(Shop, { foreignKey: "shop_id", as: "shop" });
  StockTransfer.belongsTo(DeliveryPartner, { foreignKey: "delivery_partner_id", as: "deliveryPartner" });
};

// Initialize associations
initAssociations();

module.exports = {
  sequelize,
  User,
  Address,
  Shop,
  ShopDocument,
  Category,
  Product,
  ProductVariant,
  Inventory,
  InventoryTransaction,
  Cart,
  CartItem,
  Order,
  OrderItem,
  OrderStatusHistory,
  DeliveryPartner,
  DeliveryAssignment,
  DeliveryLocation,
  DeliveryEarning,
  Coupon,
  CouponUsage,
  Payment,
  Refund,
  ShopPayout,
  Warehouse,
  InventoryBalance,
  StockMovement,
  OrderItemAllocation,
  WholesalePrice,
  PriceTier,
  ShopPricingOverride,
  B2BCart,
  B2BCartItem,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderStatusHistory,
  Supplier,
  SupplierPurchaseOrder,
  GoodsReceipt,
  GoodsReceiptItem,
  B2BDelivery,
  Invoice,
  CreditAccount,
  CreditTransaction,
  AuditLog,
  WarehouseLocation,
  StockAdjustmentRequest,
  WarehousePackage,
  WarehouseTask,
  ChartOfAccount,
  FinanceAccount,
  FinanceTransaction,
  JournalEntry,
  JournalEntryLine,
  FiscalPeriod,
  FinanceBudget,
  BankReconciliationItem,
  ShopStaff,
  IntegrationEvent,
  StockTransfer,
  StockTransferItem,
  ReturnInspection,
  Review,
  ProductReview,
  FavoriteShop,
  FavoriteProduct,
  Notification,
  DeviceToken,
  Banner,
  Offer,
  SupportTicket,
  SupportMessage,
  OtpCode,
};
