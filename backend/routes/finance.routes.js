const express = require("express");
const financeController = require("../controllers/finance.controller");
const { protect, authorize } = require("../middleware/auth.middleware");

const invoiceRouter = express.Router();
invoiceRouter.use(protect);
invoiceRouter.get("/:type/:id", authorize("CUSTOMER", "SHOP_OWNER", "FINANCE_ADMIN", "ADMIN"), financeController.getOrGenerateInvoice);

const settlementRouter = express.Router();
settlementRouter.use(protect);
settlementRouter.use(authorize("FINANCE_ADMIN", "ADMIN"));
settlementRouter.get("/", financeController.getSettlements);
settlementRouter.post("/:id/approve", financeController.approveSettlement);
settlementRouter.get("/credit-accounts", financeController.getCreditAccounts);
settlementRouter.post("/credit-accounts/:shopId", financeController.upsertCreditAccount);

const reportRouter = express.Router();
reportRouter.use(protect);
reportRouter.use(authorize("FINANCE_ADMIN", "ADMIN"));
reportRouter.get("/pnl", financeController.getPnlReport);
reportRouter.get("/audit-logs", financeController.getAuditLogs);

module.exports = {
  invoiceRouter,
  settlementRouter,
  reportRouter,
};
