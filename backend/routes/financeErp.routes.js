const express = require("express");
const router = express.Router();
const erp = require("../controllers/financeErp.controller");
const { protect, authorize } = require("../middleware/auth.middleware");

router.use(protect);
router.use(authorize("FINANCE_ADMIN", "ADMIN"));

// Dashboard & Sync
router.get("/dashboard", erp.getErpDashboard);
router.post("/sync", erp.syncPlatformData);
router.get("/notifications", erp.getFinanceNotifications);
router.get("/export", erp.exportErpExcel);

// Central Transactions & Approvals
router.get("/transactions", erp.getTransactions);
router.post("/transactions", erp.createTransaction);
router.post("/transactions/:id/approve", erp.approveAndPostTransaction);
router.post("/transactions/:id/reject", erp.rejectTransaction);
router.post("/transactions/:id/reverse", erp.reverseTransaction);

// Cash & Bank Accounts
router.get("/accounts", erp.getAccounts);
router.post("/accounts", erp.createAccount);
router.post("/accounts/transfer", erp.transferBetweenAccounts);

// Double-Entry Accounting & Statements
router.get("/coa", erp.getChartOfAccounts);
router.post("/coa", erp.createCoaAccount);
router.get("/journals", erp.getJournals);
router.post("/journals", erp.createManualJournal);
router.post("/journals/:id/reverse", erp.reverseJournal);
router.get("/statements", erp.getStatements);

// Receivables & Payables
router.get("/receivables", erp.getReceivables);
router.post("/receivables/collect", erp.collectReceivable);
router.get("/payables", erp.getPayables);
router.post("/payables/pay", erp.paySupplier);

// Tax, Budgets, Reconciliation & Fiscal Periods
router.get("/tax/gst-summary", erp.getGstSummary);
router.get("/budgets", erp.getBudgets);
router.post("/budgets", erp.createBudget);
router.get("/reconciliation", erp.getReconciliation);
router.post("/reconciliation", erp.addReconciliationItem);
router.post("/reconciliation/:id/match", erp.matchReconciliationItem);
router.get("/periods", erp.getPeriods);
router.post("/periods/:id/close", erp.closePeriod);

module.exports = router;
