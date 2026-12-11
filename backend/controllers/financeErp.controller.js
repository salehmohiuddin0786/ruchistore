const { Op } = require("sequelize");
const XLSX = require("xlsx");
const {
  ChartOfAccount,
  FinanceAccount,
  FinanceTransaction,
  JournalEntry,
  JournalEntryLine,
  FiscalPeriod,
  FinanceBudget,
  BankReconciliationItem,
  CreditAccount,
  Shop,
  Supplier,
  SupplierPurchaseOrder,
  PurchaseOrder,
  ShopPayout,
  AuditLog,
  User,
} = require("../models");
const { sequelize } = require("../config/db");
const { AppError, asyncHandler } = require("../middleware/error.middleware");
const { toPaise, toRupees } = require("../utils/money");
const { logAudit } = require("../services/auditService");
const {
  seedDefaultErpStructure,
  postBalancedJournalEntry,
  reverseJournalEntry,
  postFinanceTransaction,
  syncPlatformRecordsToErp,
  computeStatementsFromLedger,
} = require("../services/financeErpService");

const resolveDatePreset = (preset, from, to) => {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  if (from || to) return { from: from || "2020-01-01", to: to || today };
  if (preset === "today") return { from: today, to: today };
  if (preset === "yesterday") {
    const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    return { from: y, to: y };
  }
  if (preset === "7d") {
    return { from: new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10), to: today };
  }
  if (preset === "30d") {
    return { from: new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10), to: today };
  }
  if (preset === "this_month") {
    return { from: `${today.slice(0, 7)}-01`, to: today };
  }
  if (preset === "prev_month") {
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: d.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
  }
  if (preset === "fy") {
    const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    return { from: `${fyStartYear}-04-01`, to: today };
  }
  return { from: "2020-01-01", to: today };
};

/**
 * GET /api/finance-erp/dashboard
 */
const getErpDashboard = asyncHandler(async (req, res) => {
  await seedDefaultErpStructure();
  const { preset = "all", from, to } = req.query;
  const range = resolveDatePreset(preset, from, to);

  const [accounts, txs, creditAccounts, pendingPayouts, spos, statements] = await Promise.all([
    FinanceAccount.findAll({ where: { is_active: true }, order: [["id", "ASC"]] }),
    FinanceTransaction.findAll({
      where: { tx_date: { [Op.between]: [range.from, range.to] } },
      include: [
        { model: FinanceAccount, as: "sourceAccount", attributes: ["id", "name", "account_type"], required: false },
        { model: FinanceAccount, as: "destinationAccount", attributes: ["id", "name", "account_type"], required: false },
      ],
      order: [["tx_date", "DESC"], ["id", "DESC"]],
    }),
    CreditAccount.findAll({ include: [{ model: Shop, as: "shop", attributes: ["id", "name"] }] }),
    ShopPayout.findAll({ where: { status: { [Op.in]: ["PROCESSING", "PENDING"] } } }),
    SupplierPurchaseOrder.findAll({ where: { status: { [Op.in]: ["ORDERED", "PARTIALLY_RECEIVED"] } } }),
    computeStatementsFromLedger({ from: range.from, to: range.to }),
  ]);

  let cashBalancePaise = 0;
  let bankBalancePaise = 0;
  for (const a of accounts) {
    if (a.account_type === "CASH") cashBalancePaise += Number(a.current_balance_paise || 0);
    else bankBalancePaise += Number(a.current_balance_paise || 0);
  }

  let totalRevenuePaise = 0;
  let totalExpensePaise = 0;
  let pendingApprovals = 0;
  const dailyMap = new Map();
  const methodMap = new Map();
  const expenseCatMap = new Map();

  for (const t of txs) {
    if (t.status === "PENDING_APPROVAL") pendingApprovals++;
    if (t.status !== "POSTED") continue;

    const amt = Number(t.amount_paise || 0);
    const day = t.tx_date;
    const dAgg = dailyMap.get(day) || { date: day, revenuePaise: 0, expensePaise: 0 };

    if (t.tx_type === "INCOME") {
      totalRevenuePaise += amt;
      dAgg.revenuePaise += amt;
      methodMap.set(t.payment_method, (methodMap.get(t.payment_method) || 0) + amt);
    } else if (t.tx_type === "EXPENSE" || t.tx_type === "REFUND") {
      totalExpensePaise += amt;
      dAgg.expensePaise += amt;
      expenseCatMap.set(t.category, (expenseCatMap.get(t.category) || 0) + amt);
    }
    dailyMap.set(day, dAgg);
  }

  const receivablesPaise = creditAccounts.reduce((s, c) => s + toPaise(c.used_balance || 0), 0);
  const payablesPaise =
    pendingPayouts.reduce((s, p) => s + toPaise(p.amount || 0), 0) +
    spos.reduce((s, sp) => s + toPaise(sp.total_amount || 0), 0);

  const dailySeries = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14)
    .map((d) => ({
      date: d.date,
      revenue: toRupees(d.revenuePaise),
      expense: toRupees(d.expensePaise),
      net: toRupees(d.revenuePaise - d.expensePaise),
    }));

  const paymentMethods = Array.from(methodMap.entries()).map(([method, p]) => ({ method, amount: toRupees(p) }));
  const expenseCategories = Array.from(expenseCatMap.entries())
    .map(([category, p]) => ({ category, amount: toRupees(p) }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 8);

  res.json({
    success: true,
    data: {
      range,
      kpis: {
        totalRevenue: toRupees(totalRevenuePaise),
        totalExpenses: toRupees(totalExpensePaise),
        grossProfit: toRupees(totalRevenuePaise - totalExpensePaise),
        netProfit: statements.pnl.netProfit,
        cashBalance: toRupees(cashBalancePaise),
        bankBalance: toRupees(bankBalancePaise),
        accountsReceivable: toRupees(receivablesPaise),
        accountsPayable: toRupees(payablesPaise),
        pendingApprovals,
      },
      accounts: accounts.map((a) => ({
        ...a.toJSON(),
        opening_balance: toRupees(a.opening_balance_paise),
        current_balance: toRupees(a.current_balance_paise),
      })),
      charts: {
        dailySeries,
        paymentMethods,
        expenseCategories,
      },
      recentTransactions: txs.slice(0, 12).map((t) => ({
        ...t.toJSON(),
        amount: toRupees(t.amount_paise),
        tax_amount: toRupees(t.tax_amount_paise),
      })),
    },
  });
});

/**
 * POST /api/finance-erp/sync
 */
const syncPlatformData = asyncHandler(async (req, res) => {
  const result = await syncPlatformRecordsToErp(req.user.id);
  await logAudit({
    userId: req.user.id,
    action: "FINANCE_SYNC_PLATFORM",
    entityType: "FINANCE_ERP",
    entityId: "SYNC",
    afterData: result,
    req,
  });
  res.json({ success: true, data: result, message: `Synchronized ${result.syncedCount} new platform records` });
});

/**
 * GET /api/finance-erp/transactions & POST /api/finance-erp/transactions
 */
const getTransactions = asyncHandler(async (req, res) => {
  const { txType, status, search = "", from, to, page = 1, limit = 25 } = req.query;
  const where = {};
  if (txType) where.tx_type = txType;
  if (status) where.status = status;
  if (from || to) {
    where.tx_date = {};
    if (from) where.tx_date[Op.gte] = from;
    if (to) where.tx_date[Op.lte] = to;
  }
  if (search) {
    where[Op.or] = [
      { tx_number: { [Op.like]: `%${search}%` } },
      { category: { [Op.like]: `%${search}%` } },
      { party_name: { [Op.like]: `%${search}%` } },
      { description: { [Op.like]: `%${search}%` } },
      { reference_number: { [Op.like]: `%${search}%` } },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 25));

  const { count, rows } = await FinanceTransaction.findAndCountAll({
    where,
    include: [
      { model: FinanceAccount, as: "sourceAccount", attributes: ["id", "name", "account_type"], required: false },
      { model: FinanceAccount, as: "destinationAccount", attributes: ["id", "name", "account_type"], required: false },
      { model: User, as: "createdBy", attributes: ["id", "name", "role"], required: false },
      { model: User, as: "approvedBy", attributes: ["id", "name", "role"], required: false },
    ],
    order: [["tx_date", "DESC"], ["id", "DESC"]],
    limit: pageSize,
    offset: (pageNum - 1) * pageSize,
  });

  res.json({
    success: true,
    data: {
      transactions: rows.map((r) => ({
        ...r.toJSON(),
        amount: toRupees(r.amount_paise),
        paid_amount: toRupees(r.paid_amount_paise),
        tax_amount: toRupees(r.tax_amount_paise),
      })),
      pagination: { page: pageNum, limit: pageSize, total: count, totalPages: Math.max(1, Math.ceil(count / pageSize)) },
    },
  });
});

const createTransaction = asyncHandler(async (req, res) => {
  const {
    txDate,
    txType,
    category,
    referenceNumber,
    description,
    amount,
    taxAmount = 0,
    cgst = 0,
    sgst = 0,
    igst = 0,
    hsnSac,
    paymentMethod = "CASH",
    sourceAccountId,
    destinationAccountId,
    partyType = "INTERNAL",
    partyId,
    partyName,
    dueDate,
    isRecurring = false,
    recurringInterval,
    submitForApproval = false,
    autoPost = false,
    idempotencyKey,
  } = req.body;

  const amountPaise = toPaise(amount);
  if (!txType || !category || amountPaise <= 0) {
    throw new AppError("Valid transaction type, category, and positive amount are required", 400, "INVALID_TX");
  }

  if (idempotencyKey) {
    const dup = await FinanceTransaction.findOne({ where: { idempotency_key: idempotencyKey } });
    if (dup) {
      return res.json({ success: true, data: { transaction: dup, duplicatePrevented: true } });
    }
  }

  const dateStr = txDate || new Date().toISOString().slice(0, 10);
  const txNumber = `FIN-${dateStr.slice(2).replace(/-/g, "")}-${Math.floor(10000 + Math.random() * 90000)}`;

  const created = await sequelize.transaction(async (t) => {
    const tx = await FinanceTransaction.create(
      {
        tx_number: txNumber,
        tx_date: dateStr,
        tx_type: txType,
        category,
        reference_number: referenceNumber || null,
        description: description || null,
        amount_paise: amountPaise,
        paid_amount_paise: txType === "EXPENSE" && !autoPost ? 0 : amountPaise,
        tax_amount_paise: toPaise(taxAmount),
        cgst_paise: toPaise(cgst),
        sgst_paise: toPaise(sgst),
        igst_paise: toPaise(igst),
        hsn_sac: hsnSac || null,
        payment_method: paymentMethod,
        source_account_id: sourceAccountId ? Number(sourceAccountId) : null,
        destination_account_id: destinationAccountId ? Number(destinationAccountId) : null,
        party_type: partyType,
        party_id: partyId ? Number(partyId) : null,
        party_name: partyName || null,
        due_date: dueDate || null,
        is_recurring: Boolean(isRecurring),
        recurring_interval: recurringInterval || null,
        status: submitForApproval ? "PENDING_APPROVAL" : "DRAFT",
        created_by_id: req.user.id,
        idempotency_key: idempotencyKey || null,
      },
      { transaction: t }
    );

    if (autoPost && !submitForApproval) {
      await postFinanceTransaction(tx.id, req.user.id, t, { enforceSegregation: false });
    }

    await logAudit({
      userId: req.user.id,
      action: "CREATE_FINANCE_TX",
      entityType: "FINANCE_TX",
      entityId: tx.id,
      afterData: { txNumber, txType, amountPaise, status: tx.status },
      req,
      transaction: t,
    });

    return tx;
  });

  res.status(201).json({ success: true, data: { transaction: created } });
});

const approveAndPostTransaction = asyncHandler(async (req, res) => {
  const tx = await sequelize.transaction(async (t) => {
    const posted = await postFinanceTransaction(req.params.id, req.user.id, t, { enforceSegregation: true });
    await logAudit({
      userId: req.user.id,
      action: "APPROVE_POST_FINANCE_TX",
      entityType: "FINANCE_TX",
      entityId: posted.id,
      afterData: { status: "POSTED" },
      req,
      transaction: t,
    });
    return posted;
  });
  res.json({ success: true, data: { transaction: tx }, message: "Transaction approved and posted to General Ledger" });
});

const rejectTransaction = asyncHandler(async (req, res) => {
  const tx = await FinanceTransaction.findByPk(req.params.id);
  if (!tx) throw new AppError("Transaction not found", 404, "TX_NOT_FOUND");
  if (["POSTED", "REVERSED"].includes(tx.status)) {
    throw new AppError("Posted transactions cannot be rejected; use reversal instead", 400, "USE_REVERSAL");
  }
  await tx.update({ status: "REJECTED", approved_by_id: req.user.id, rejection_reason: req.body.reason || "Rejected by Finance" });
  res.json({ success: true, data: { transaction: tx } });
});

const reverseTransaction = asyncHandler(async (req, res) => {
  const result = await sequelize.transaction(async (t) => {
    const tx = await FinanceTransaction.findByPk(req.params.id, { transaction: t });
    if (!tx) throw new AppError("Transaction not found", 404, "TX_NOT_FOUND");
    if (tx.status !== "POSTED") throw new AppError("Only posted transactions can be reversed", 400, "NOT_POSTED");

    const linkedJournal = await JournalEntry.findOne({
      where: { reference_type: "FINANCE_TX", reference_id: tx.id, status: "POSTED" },
      transaction: t,
    });
    if (linkedJournal) {
      await reverseJournalEntry(linkedJournal.id, req.user.id, req.body.reason || "Transaction reversed", t);
    }

    // Reverse account balance effect
    const amount = Number(tx.amount_paise || 0);
    if (tx.tx_type === "INCOME" || tx.tx_type === "CUSTOMER_PAYMENT" || tx.tx_type === "OPENING_BALANCE") {
      const acc = await FinanceAccount.findByPk(tx.destination_account_id || tx.source_account_id, { transaction: t });
      if (acc) await acc.update({ current_balance_paise: Number(acc.current_balance_paise) - amount }, { transaction: t });
    } else if (tx.tx_type === "EXPENSE" || tx.tx_type === "SUPPLIER_PAYMENT" || tx.tx_type === "REFUND") {
      const acc = await FinanceAccount.findByPk(tx.source_account_id, { transaction: t });
      if (acc) await acc.update({ current_balance_paise: Number(acc.current_balance_paise) + amount }, { transaction: t });
    } else if (tx.tx_type === "ACCOUNT_TRANSFER") {
      const src = await FinanceAccount.findByPk(tx.source_account_id, { transaction: t });
      const dst = await FinanceAccount.findByPk(tx.destination_account_id, { transaction: t });
      if (src) await src.update({ current_balance_paise: Number(src.current_balance_paise) + amount }, { transaction: t });
      if (dst) await dst.update({ current_balance_paise: Number(dst.current_balance_paise) - amount }, { transaction: t });
    }

    await tx.update({ status: "REVERSED", reversed_by_id: req.user.id }, { transaction: t });
    await logAudit({
      userId: req.user.id,
      action: "REVERSE_FINANCE_TX",
      entityType: "FINANCE_TX",
      entityId: tx.id,
      afterData: { reason: req.body.reason || "Reversed" },
      req,
      transaction: t,
    });
    return tx;
  });
  res.json({ success: true, data: { transaction: result }, message: "Transaction reversed with offsetting journal entry" });
});

/**
 * Accounts & Internal Transfers
 */
const getAccounts = asyncHandler(async (req, res) => {
  await seedDefaultErpStructure();
  const accounts = await FinanceAccount.findAll({
    include: [{ model: ChartOfAccount, as: "coaAccount", attributes: ["id", "code", "name"] }],
    order: [["id", "ASC"]],
  });
  res.json({
    success: true,
    data: {
      accounts: accounts.map((a) => ({
        ...a.toJSON(),
        opening_balance: toRupees(a.opening_balance_paise),
        current_balance: toRupees(a.current_balance_paise),
      })),
    },
  });
});

const createAccount = asyncHandler(async (req, res) => {
  const { name, accountType, maskedIdentifier, openingBalance = 0 } = req.body;
  if (!name || !accountType) throw new AppError("Account name and type are required", 400, "MISSING_FIELDS");
  const { coaByCode } = await seedDefaultErpStructure();
  const coaCode = accountType === "CASH" ? "1001" : accountType === "UPI" || accountType === "PAYMENT_GATEWAY" ? "1003" : "1002";
  const openPaise = toPaise(openingBalance);

  const account = await sequelize.transaction(async (t) => {
    const created = await FinanceAccount.create(
      {
        name,
        account_type: accountType,
        masked_identifier: maskedIdentifier || null,
        coa_account_id: coaByCode.get(coaCode)?.id,
        opening_balance_paise: openPaise,
        current_balance_paise: 0,
      },
      { transaction: t }
    );

    if (openPaise > 0) {
      const tx = await FinanceTransaction.create(
        {
          tx_number: `FIN-OPEN-${created.id}-${Date.now()}`,
          tx_date: new Date().toISOString().slice(0, 10),
          tx_type: "OPENING_BALANCE",
          category: "Opening Balance",
          description: `Opening balance for ${name}`,
          amount_paise: openPaise,
          destination_account_id: created.id,
          status: "APPROVED",
          created_by_id: req.user.id,
        },
        { transaction: t }
      );
      await postFinanceTransaction(tx.id, req.user.id, t, { enforceSegregation: false });
    }
    return created;
  });
  res.status(201).json({ success: true, data: { account } });
});

const transferBetweenAccounts = asyncHandler(async (req, res) => {
  const { sourceAccountId, destinationAccountId, amount, referenceNumber, description, txDate } = req.body;
  const amountPaise = toPaise(amount);
  if (!sourceAccountId || !destinationAccountId || Number(sourceAccountId) === Number(destinationAccountId) || amountPaise <= 0) {
    throw new AppError("Valid distinct accounts and positive amount are required", 400, "INVALID_TRANSFER");
  }
  const dateStr = txDate || new Date().toISOString().slice(0, 10);
  const tx = await sequelize.transaction(async (t) => {
    const created = await FinanceTransaction.create(
      {
        tx_number: `FIN-TRF-${dateStr.slice(2).replace(/-/g, "")}-${Math.floor(10000 + Math.random() * 90000)}`,
        tx_date: dateStr,
        tx_type: "ACCOUNT_TRANSFER",
        category: "Internal Fund Transfer",
        reference_number: referenceNumber || null,
        description: description || "Internal cash/bank transfer",
        amount_paise: amountPaise,
        payment_method: "BANK_TRANSFER",
        source_account_id: Number(sourceAccountId),
        destination_account_id: Number(destinationAccountId),
        party_type: "INTERNAL",
        status: "APPROVED",
        created_by_id: req.user.id,
      },
      { transaction: t }
    );
    await postFinanceTransaction(created.id, req.user.id, t, { enforceSegregation: false });
    return created;
  });
  res.status(201).json({ success: true, data: { transaction: tx }, message: "Transfer posted (no income/expense impact)" });
});

/**
 * Chart of Accounts, Journals & Statements
 */
const getChartOfAccounts = asyncHandler(async (req, res) => {
  await seedDefaultErpStructure();
  const accounts = await ChartOfAccount.findAll({ order: [["code", "ASC"]] });
  res.json({ success: true, data: { accounts } });
});

const createCoaAccount = asyncHandler(async (req, res) => {
  const { code, name, accountGroup, subType = "GENERAL" } = req.body;
  if (!code || !name || !accountGroup) throw new AppError("Code, name, and accountGroup are required", 400, "MISSING_FIELDS");
  const normalBalance = ["ASSET", "EXPENSE"].includes(accountGroup) ? "DEBIT" : "CREDIT";
  const account = await ChartOfAccount.create({
    code: String(code).trim(),
    name: String(name).trim(),
    account_group: accountGroup,
    sub_type: subType,
    normal_balance: normalBalance,
    is_system: false,
  });
  res.status(201).json({ success: true, data: { account } });
});

const getJournals = asyncHandler(async (req, res) => {
  const entries = await JournalEntry.findAll({
    include: [
      {
        model: JournalEntryLine,
        as: "lines",
        include: [{ model: ChartOfAccount, as: "account", attributes: ["id", "code", "name", "account_group"] }],
      },
    ],
    order: [["entry_date", "DESC"], ["id", "DESC"]],
    limit: 100,
  });
  res.json({
    success: true,
    data: {
      journals: entries.map((e) => ({
        ...e.toJSON(),
        total_debit: toRupees(e.total_debit_paise),
        total_credit: toRupees(e.total_credit_paise),
        lines: (e.lines || []).map((l) => ({
          ...l.toJSON(),
          debit: toRupees(l.debit_paise),
          credit: toRupees(l.credit_paise),
        })),
      })),
    },
  });
});

const createManualJournal = asyncHandler(async (req, res) => {
  const { entryDate, description, lines } = req.body;
  const formattedLines = (lines || []).map((l) => ({
    coaAccountId: Number(l.coaAccountId),
    debitPaise: toPaise(l.debit || 0),
    creditPaise: toPaise(l.credit || 0),
    memo: l.memo || null,
  }));
  const entry = await sequelize.transaction(async (t) => {
    await seedDefaultErpStructure(t);
    return postBalancedJournalEntry({
      entryDate,
      description,
      referenceType: "MANUAL_JOURNAL",
      lines: formattedLines,
      userId: req.user.id,
      transaction: t,
    });
  });
  res.status(201).json({ success: true, data: { journal: entry } });
});

const reverseJournal = asyncHandler(async (req, res) => {
  const rev = await sequelize.transaction((t) => reverseJournalEntry(req.params.id, req.user.id, req.body.reason, t));
  res.json({ success: true, data: { reversal: rev } });
});

const getStatements = asyncHandler(async (req, res) => {
  await seedDefaultErpStructure();
  const { from, to } = req.query;
  const statements = await computeStatementsFromLedger({ from, to });
  res.json({ success: true, data: statements });
});

/**
 * Receivables, Payables & Aging
 */
const getReceivables = asyncHandler(async (req, res) => {
  const [creditAccounts, unpaidB2b] = await Promise.all([
    CreditAccount.findAll({ include: [{ model: Shop, as: "shop", attributes: ["id", "name", "phone"] }] }),
    PurchaseOrder.findAll({
      where: { payment_status: { [Op.ne]: "PAID" }, status: { [Op.notIn]: ["CANCELLED", "REJECTED"] } },
      include: [{ model: Shop, as: "shop", attributes: ["id", "name", "phone"] }],
      order: [["created_at", "DESC"]],
    }),
  ]);
  res.json({ success: true, data: { creditAccounts, openReceivables: unpaidB2b } });
});

const collectReceivable = asyncHandler(async (req, res) => {
  const { shopId, poId, amount, destinationAccountId, paymentMethod = "BANK_TRANSFER", referenceNumber } = req.body;
  const amountPaise = toPaise(amount);
  if (amountPaise <= 0) throw new AppError("Collection amount must be positive", 400, "INVALID_AMOUNT");

  const tx = await sequelize.transaction(async (t) => {
    const shop = shopId ? await Shop.findByPk(shopId, { transaction: t }) : null;
    if (poId) {
      const po = await PurchaseOrder.findByPk(poId, { transaction: t });
      if (po) await po.update({ payment_status: "PAID" }, { transaction: t });
    }
    if (shopId) {
      const cred = await CreditAccount.findOne({ where: { shop_id: shopId }, transaction: t });
      if (cred) {
        const nextUsed = Math.max(0, toPaise(cred.used_balance) - amountPaise);
        await cred.update({ used_balance: toRupees(nextUsed) }, { transaction: t });
      }
    }
    const created = await FinanceTransaction.create(
      {
        tx_number: `FIN-COL-${Date.now()}`,
        tx_date: new Date().toISOString().slice(0, 10),
        tx_type: "CUSTOMER_PAYMENT",
        category: "Customer Collection",
        reference_number: referenceNumber || (poId ? `PO-${poId}` : null),
        description: `Receivable collection from ${shop?.name || "Shop"}`,
        amount_paise: amountPaise,
        payment_method: paymentMethod,
        destination_account_id: destinationAccountId ? Number(destinationAccountId) : null,
        party_type: "SHOP",
        party_id: shopId ? Number(shopId) : null,
        party_name: shop?.name || "Shop",
        status: "APPROVED",
        created_by_id: req.user.id,
      },
      { transaction: t }
    );
    await postFinanceTransaction(created.id, req.user.id, t, { enforceSegregation: false });
    return created;
  });
  res.status(201).json({ success: true, data: { transaction: tx } });
});

const getPayables = asyncHandler(async (req, res) => {
  const [spos, unpaidExpenses] = await Promise.all([
    SupplierPurchaseOrder.findAll({
      where: { status: { [Op.ne]: "CANCELLED" } },
      include: [{ model: Supplier, as: "supplier", attributes: ["id", "name", "code", "phone"] }],
      order: [["created_at", "DESC"]],
    }),
    FinanceTransaction.findAll({
      where: { tx_type: "EXPENSE", status: { [Op.in]: ["APPROVED", "PARTIALLY_PAID", "PENDING_APPROVAL"] } },
      order: [["due_date", "ASC"]],
    }),
  ]);

  const nowMs = Date.now();
  const aging = { current: 0, days1_30: 0, days31_60: 0, days61_90: 0, days90Plus: 0 };
  for (const exp of unpaidExpenses) {
    const outstanding = toRupees(Number(exp.amount_paise) - Number(exp.paid_amount_paise));
    if (outstanding <= 0) continue;
    const dueMs = exp.due_date ? new Date(exp.due_date).getTime() : nowMs;
    const overdueDays = Math.floor((nowMs - dueMs) / 86400000);
    if (overdueDays <= 0) aging.current += outstanding;
    else if (overdueDays <= 30) aging.days1_30 += outstanding;
    else if (overdueDays <= 60) aging.days31_60 += outstanding;
    else if (overdueDays <= 90) aging.days61_90 += outstanding;
    else aging.days90Plus += outstanding;
  }

  res.json({ success: true, data: { supplierOrders: spos, unpaidExpenses, aging } });
});

const paySupplier = asyncHandler(async (req, res) => {
  const { supplierId, amount, sourceAccountId, paymentMethod = "BANK_TRANSFER", referenceNumber, description } = req.body;
  const amountPaise = toPaise(amount);
  if (amountPaise <= 0) throw new AppError("Payment amount must be positive", 400, "INVALID_AMOUNT");
  const supplier = supplierId ? await Supplier.findByPk(supplierId) : null;

  const tx = await sequelize.transaction(async (t) => {
    const created = await FinanceTransaction.create(
      {
        tx_number: `FIN-PAY-${Date.now()}`,
        tx_date: new Date().toISOString().slice(0, 10),
        tx_type: "SUPPLIER_PAYMENT",
        category: "Supplier Payment",
        reference_number: referenceNumber || null,
        description: description || `Payment to ${supplier?.name || "Supplier"}`,
        amount_paise: amountPaise,
        payment_method: paymentMethod,
        source_account_id: sourceAccountId ? Number(sourceAccountId) : null,
        party_type: "SUPPLIER",
        party_id: supplierId ? Number(supplierId) : null,
        party_name: supplier?.name || "Supplier",
        status: "APPROVED",
        created_by_id: req.user.id,
      },
      { transaction: t }
    );
    await postFinanceTransaction(created.id, req.user.id, t, { enforceSegregation: false });
    return created;
  });
  res.status(201).json({ success: true, data: { transaction: tx } });
});

/**
 * Tax (India GST), Budgets, Reconciliation, Fiscal Periods, Notifications & Export
 */
const getGstSummary = asyncHandler(async (req, res) => {
  const txs = await FinanceTransaction.findAll({ where: { status: "POSTED" } });
  let outputTaxPaise = 0;
  let inputTaxPaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  for (const t of txs) {
    if (t.tx_type === "INCOME") outputTaxPaise += Number(t.tax_amount_paise || 0);
    if (t.tx_type === "EXPENSE") inputTaxPaise += Number(t.tax_amount_paise || 0);
    cgstPaise += Number(t.cgst_paise || 0);
    sgstPaise += Number(t.sgst_paise || 0);
    igstPaise += Number(t.igst_paise || 0);
  }

  res.json({
    success: true,
    data: {
      outputGst: toRupees(outputTaxPaise),
      inputGstCredit: toRupees(inputTaxPaise),
      netGstLiability: toRupees(outputTaxPaise - inputTaxPaise),
      cgst: toRupees(cgstPaise),
      sgst: toRupees(sgstPaise),
      igst: toRupees(igstPaise),
    },
  });
});

const getBudgets = asyncHandler(async (req, res) => {
  const [budgets, expenses] = await Promise.all([
    FinanceBudget.findAll({ where: { is_active: true }, order: [["period_key", "DESC"]] }),
    FinanceTransaction.findAll({ where: { tx_type: "EXPENSE", status: "POSTED" } }),
  ]);

  const enriched = budgets.map((b) => {
    const actualPaise = expenses
      .filter((e) => e.category.toLowerCase() === b.category.toLowerCase() && String(e.tx_date).startsWith(b.period_key))
      .reduce((s, e) => s + Number(e.amount_paise || 0), 0);
    const limit = toRupees(b.limit_paise);
    const actual = toRupees(actualPaise);
    const utilizationPct = limit > 0 ? Number(((actual / limit) * 100).toFixed(1)) : 0;
    return {
      ...b.toJSON(),
      limit,
      actual,
      utilizationPct,
      isOverThreshold: utilizationPct >= b.warning_threshold_pct,
    };
  });
  res.json({ success: true, data: { budgets: enriched } });
});

const createBudget = asyncHandler(async (req, res) => {
  const { name, category, department = "Operations", periodType = "MONTHLY", periodKey, limit, warningThresholdPct = 80 } = req.body;
  if (!name || !category || !periodKey || !limit) throw new AppError("All budget fields are required", 400, "MISSING_FIELDS");
  const budget = await FinanceBudget.create({
    name,
    category,
    department,
    period_type: periodType,
    period_key: periodKey,
    limit_paise: toPaise(limit),
    warning_threshold_pct: Number(warningThresholdPct),
  });
  res.status(201).json({ success: true, data: { budget } });
});

const getReconciliation = asyncHandler(async (req, res) => {
  const items = await BankReconciliationItem.findAll({
    include: [{ model: FinanceAccount, as: "financeAccount", attributes: ["id", "name", "masked_identifier"] }],
    order: [["statement_date", "DESC"], ["id", "DESC"]],
  });
  res.json({
    success: true,
    data: { items: items.map((i) => ({ ...i.toJSON(), amount: toRupees(i.amount_paise) })) },
  });
});

const addReconciliationItem = asyncHandler(async (req, res) => {
  const { financeAccountId, statementDate, referenceNumber, description, amount, direction = "CREDIT" } = req.body;
  if (!financeAccountId || !description || !amount) throw new AppError("Account, description, and amount are required", 400, "MISSING_FIELDS");
  const item = await BankReconciliationItem.create({
    finance_account_id: Number(financeAccountId),
    statement_date: statementDate || new Date().toISOString().slice(0, 10),
    reference_number: referenceNumber || null,
    description,
    amount_paise: toPaise(amount),
    direction,
  });
  res.status(201).json({ success: true, data: { item } });
});

const matchReconciliationItem = asyncHandler(async (req, res) => {
  const { transactionId } = req.body;
  const item = await BankReconciliationItem.findByPk(req.params.id);
  if (!item) throw new AppError("Reconciliation item not found", 404, "NOT_FOUND");
  const tx = await FinanceTransaction.findByPk(transactionId);
  if (!tx) throw new AppError("Transaction not found", 404, "TX_NOT_FOUND");
  if (Number(tx.amount_paise) !== Number(item.amount_paise)) {
    throw new AppError("Statement amount does not match transaction amount", 400, "AMOUNT_MISMATCH");
  }
  await item.update({
    matched_transaction_id: tx.id,
    status: "MATCHED",
    reconciled_by_id: req.user.id,
    reconciled_at: new Date(),
  });
  res.json({ success: true, data: { item } });
});

const getPeriods = asyncHandler(async (req, res) => {
  await seedDefaultErpStructure();
  const periods = await FiscalPeriod.findAll({ order: [["start_date", "DESC"]] });
  res.json({ success: true, data: { periods } });
});

const closePeriod = asyncHandler(async (req, res) => {
  const period = await FiscalPeriod.findByPk(req.params.id);
  if (!period) throw new AppError("Fiscal period not found", 404, "NOT_FOUND");
  await period.update({ status: "CLOSED", closed_by_id: req.user.id, closed_at: new Date() });
  res.json({ success: true, data: { period } });
});

const getFinanceNotifications = asyncHandler(async (req, res) => {
  const [pendingTx, unreconciled, budgets] = await Promise.all([
    FinanceTransaction.count({ where: { status: "PENDING_APPROVAL" } }),
    BankReconciliationItem.count({ where: { status: "UNMATCHED" } }),
    FinanceBudget.findAll({ where: { is_active: true } }),
  ]);
  const alerts = [];
  if (pendingTx > 0) alerts.push({ id: "pending-tx", severity: "warning", title: `${pendingTx} Financial Transactions Pending Approval`, href: "/finance/transactions" });
  if (unreconciled > 0) alerts.push({ id: "unrec", severity: "info", title: `${unreconciled} Unreconciled Bank Statement Lines`, href: "/finance/reconciliation" });
  if (budgets.length === 0) alerts.push({ id: "no-budget", severity: "info", title: "Configure Monthly Department Budgets", href: "/finance/budgets" });
  res.json({ success: true, data: { alerts } });
});

const exportErpExcel = asyncHandler(async (req, res) => {
  const { type = "transactions" } = req.query;
  const wb = XLSX.utils.book_new();
  let rows = [];

  if (type === "transactions") {
    const txs = await FinanceTransaction.findAll({ order: [["tx_date", "DESC"]], limit: 1000 });
    rows = txs.map((t) => ({
      tx_number: t.tx_number,
      date: t.tx_date,
      type: t.tx_type,
      category: t.category,
      party: t.party_name || "",
      method: t.payment_method,
      amount: toRupees(t.amount_paise),
      tax: toRupees(t.tax_amount_paise),
      status: t.status,
      reference: t.reference_number || "",
    }));
  } else {
    const statements = await computeStatementsFromLedger();
    rows = statements.trialBalance.rows;
  }

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ message: "No data" }]), type);
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="ruchi_finance_${type}.xlsx"`);
  res.send(buf);
});

module.exports = {
  getErpDashboard,
  syncPlatformData,
  getTransactions,
  createTransaction,
  approveAndPostTransaction,
  rejectTransaction,
  reverseTransaction,
  getAccounts,
  createAccount,
  transferBetweenAccounts,
  getChartOfAccounts,
  createCoaAccount,
  getJournals,
  createManualJournal,
  reverseJournal,
  getStatements,
  getReceivables,
  collectReceivable,
  getPayables,
  paySupplier,
  getGstSummary,
  getBudgets,
  createBudget,
  getReconciliation,
  addReconciliationItem,
  matchReconciliationItem,
  getPeriods,
  closePeriod,
  getFinanceNotifications,
  exportErpExcel,
};
