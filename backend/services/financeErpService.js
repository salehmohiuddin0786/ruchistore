const { Op } = require("sequelize");
const {
  ChartOfAccount,
  FinanceAccount,
  FinanceTransaction,
  JournalEntry,
  JournalEntryLine,
  FiscalPeriod,
  Order,
  PurchaseOrder,
  SupplierPurchaseOrder,
  Supplier,
  Refund,
  Shop,
  User,
} = require("../models");
const { sequelize } = require("../config/db");
const { AppError } = require("../middleware/error.middleware");
const { toPaise, toRupees } = require("../utils/money");
const { logAudit } = require("./auditService");

const DEFAULT_COA = [
  { code: "1001", name: "Cash in Hand", account_group: "ASSET", sub_type: "CASH", normal_balance: "DEBIT", is_system: true },
  { code: "1002", name: "HDFC Main Bank Account", account_group: "ASSET", sub_type: "BANK", normal_balance: "DEBIT", is_system: true },
  { code: "1003", name: "UPI & Payment Gateway Clearing", account_group: "ASSET", sub_type: "UPI", normal_balance: "DEBIT", is_system: true },
  { code: "1101", name: "Accounts Receivable", account_group: "ASSET", sub_type: "RECEIVABLE", normal_balance: "DEBIT", is_system: true },
  { code: "1201", name: "Merchandise Inventory", account_group: "ASSET", sub_type: "INVENTORY", normal_balance: "DEBIT", is_system: true },
  { code: "2001", name: "Accounts Payable", account_group: "LIABILITY", sub_type: "PAYABLE", normal_balance: "CREDIT", is_system: true },
  { code: "2101", name: "GST Output Tax Payable", account_group: "LIABILITY", sub_type: "TAX_PAYABLE", normal_balance: "CREDIT", is_system: true },
  { code: "2102", name: "GST Input Tax Credit", account_group: "ASSET", sub_type: "TAX_CREDIT", normal_balance: "DEBIT", is_system: true },
  { code: "2201", name: "Outstanding Expenses", account_group: "LIABILITY", sub_type: "OUTSTANDING_EXPENSE", normal_balance: "CREDIT", is_system: true },
  { code: "3001", name: "Owner Capital", account_group: "EQUITY", sub_type: "CAPITAL", normal_balance: "CREDIT", is_system: true },
  { code: "3002", name: "Retained Earnings", account_group: "EQUITY", sub_type: "RETAINED_EARNINGS", normal_balance: "CREDIT", is_system: true },
  { code: "4001", name: "Product Sales Revenue", account_group: "INCOME", sub_type: "SALES", normal_balance: "CREDIT", is_system: true },
  { code: "4002", name: "Delivery & Service Income", account_group: "INCOME", sub_type: "SERVICE_INCOME", normal_balance: "CREDIT", is_system: true },
  { code: "4003", name: "Other Business Income", account_group: "INCOME", sub_type: "OTHER_INCOME", normal_balance: "CREDIT", is_system: true },
  { code: "5001", name: "Cost of Goods Sold (COGS)", account_group: "EXPENSE", sub_type: "COGS", normal_balance: "DEBIT", is_system: true },
  { code: "5002", name: "Salaries & Wages", account_group: "EXPENSE", sub_type: "SALARIES", normal_balance: "DEBIT", is_system: true },
  { code: "5003", name: "Rent & Warehouse Facility", account_group: "EXPENSE", sub_type: "RENT", normal_balance: "DEBIT", is_system: true },
  { code: "5004", name: "Utilities & Internet", account_group: "EXPENSE", sub_type: "UTILITIES", normal_balance: "DEBIT", is_system: true },
  { code: "5005", name: "Delivery & Fuel Expenses", account_group: "EXPENSE", sub_type: "DELIVERY", normal_balance: "DEBIT", is_system: true },
  { code: "5006", name: "Marketing & Advertising", account_group: "EXPENSE", sub_type: "MARKETING", normal_balance: "DEBIT", is_system: true },
  { code: "5007", name: "Bank & Gateway Charges", account_group: "EXPENSE", sub_type: "BANK_CHARGES", normal_balance: "DEBIT", is_system: true },
  { code: "5008", name: "General Operating Expenses", account_group: "EXPENSE", sub_type: "OPERATING", normal_balance: "DEBIT", is_system: true },
];

/**
 * Pure validator: guarantees Total Debit === Total Credit > 0 in integer paise.
 */
function validateBalancedLines(lines) {
  if (!Array.isArray(lines) || lines.length < 2) {
    throw new AppError("Journal entry must have at least 2 lines", 400, "INVALID_JOURNAL_LINES");
  }
  let totalDebitPaise = 0;
  let totalCreditPaise = 0;

  for (const line of lines) {
    const d = Math.round(Number(line.debitPaise ?? line.debit_paise ?? 0));
    const c = Math.round(Number(line.creditPaise ?? line.credit_paise ?? 0));
    if (isNaN(d) || isNaN(c) || d < 0 || c < 0) {
      throw new AppError("Debit and credit amounts must be non-negative integers", 400, "INVALID_JOURNAL_AMOUNT");
    }
    if (d > 0 && c > 0) {
      throw new AppError("A single journal line cannot have both debit and credit", 400, "INVALID_JOURNAL_LINE");
    }
    if (d === 0 && c === 0) {
      throw new AppError("Journal line amount cannot be zero", 400, "ZERO_JOURNAL_LINE");
    }
    totalDebitPaise += d;
    totalCreditPaise += c;
  }

  if (totalDebitPaise <= 0 || totalDebitPaise !== totalCreditPaise) {
    throw new AppError(
      `Unbalanced journal entry: Debit (${totalDebitPaise}p) != Credit (${totalCreditPaise}p)`,
      400,
      "UNBALANCED_JOURNAL"
    );
  }
  return { totalDebitPaise, totalCreditPaise };
}

async function seedDefaultErpStructure(transaction = null) {
  const opts = transaction ? { transaction } : {};
  for (const acc of DEFAULT_COA) {
    await ChartOfAccount.findOrCreate({
      where: { code: acc.code },
      defaults: acc,
      ...opts,
    });
  }

  const coaRows = await ChartOfAccount.findAll(opts);
  const coaByCode = new Map(coaRows.map((c) => [c.code, c]));

  const defaultAccounts = [
    { name: "Main Cash Register", account_type: "CASH", masked_identifier: "CASH-REG-01", coa_account_id: coaByCode.get("1001")?.id },
    { name: "HDFC Main Current Account", account_type: "BANK", masked_identifier: "HDFC •••• 4521", coa_account_id: coaByCode.get("1002")?.id },
    { name: "UPI & Razorpay Settlement", account_type: "UPI", masked_identifier: "ruchistore@hdfc", coa_account_id: coaByCode.get("1003")?.id },
  ];

  for (const fa of defaultAccounts) {
    await FinanceAccount.findOrCreate({
      where: { name: fa.name },
      defaults: { ...fa, opening_balance_paise: 0, current_balance_paise: 0 },
      ...opts,
    });
  }

  await FiscalPeriod.findOrCreate({
    where: { name: "FY 2026-27" },
    defaults: { start_date: "2026-04-01", end_date: "2027-03-31", status: "OPEN" },
    ...opts,
  });

  return { coaByCode };
}

async function ensurePeriodOpen(entryDate, transaction = null) {
  const closed = await FiscalPeriod.findOne({
    where: {
      status: "CLOSED",
      start_date: { [Op.lte]: entryDate },
      end_date: { [Op.gte]: entryDate },
    },
    ...(transaction ? { transaction } : {}),
  });
  if (closed) {
    throw new AppError(`Cannot post into closed fiscal period '${closed.name}'`, 400, "CLOSED_PERIOD");
  }
}

async function postBalancedJournalEntry({ entryDate, description, referenceType, referenceId, lines, userId, transaction }) {
  const dateStr = entryDate || new Date().toISOString().slice(0, 10);
  await ensurePeriodOpen(dateStr, transaction);
  const { totalDebitPaise, totalCreditPaise } = validateBalancedLines(lines);

  const period = await FiscalPeriod.findOne({
    where: { start_date: { [Op.lte]: dateStr }, end_date: { [Op.gte]: dateStr } },
    ...(transaction ? { transaction } : {}),
  });

  const entryNumber = `JE-${dateStr.slice(2).replace(/-/g, "")}-${Math.floor(10000 + Math.random() * 90000)}`;
  const entry = await JournalEntry.create(
    {
      entry_number: entryNumber,
      entry_date: dateStr,
      fiscal_period_id: period?.id || null,
      reference_type: referenceType || "MANUAL",
      reference_id: referenceId || null,
      description: String(description || "Journal Entry").slice(0, 255),
      total_debit_paise: totalDebitPaise,
      total_credit_paise: totalCreditPaise,
      status: "POSTED",
      created_by_id: userId,
      posted_by_id: userId,
    },
    { transaction }
  );

  for (const line of lines) {
    await JournalEntryLine.create(
      {
        journal_entry_id: entry.id,
        coa_account_id: Number(line.coaAccountId ?? line.coa_account_id),
        debit_paise: Math.round(Number(line.debitPaise ?? line.debit_paise ?? 0)),
        credit_paise: Math.round(Number(line.creditPaise ?? line.credit_paise ?? 0)),
        memo: line.memo || null,
      },
      { transaction }
    );
  }

  return entry;
}

async function reverseJournalEntry(journalEntryId, userId, reason, transaction) {
  const entry = await JournalEntry.findByPk(journalEntryId, {
    include: [{ model: JournalEntryLine, as: "lines" }],
    transaction,
  });
  if (!entry) throw new AppError("Journal entry not found", 404, "JOURNAL_NOT_FOUND");
  if (entry.status === "REVERSED") {
    throw new AppError("Journal entry is already reversed", 400, "ALREADY_REVERSED");
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const revLines = (entry.lines || []).map((l) => ({
    coaAccountId: l.coa_account_id,
    debitPaise: Number(l.credit_paise || 0),
    creditPaise: Number(l.debit_paise || 0),
    memo: `Reversal of ${entry.entry_number}: ${reason || "Correction"}`,
  }));

  const reversal = await postBalancedJournalEntry({
    entryDate: todayStr,
    description: `REVERSAL (${entry.entry_number}): ${reason || entry.description}`,
    referenceType: "REVERSAL",
    referenceId: entry.id,
    lines: revLines,
    userId,
    transaction,
  });
  await reversal.update({ reversal_of_id: entry.id }, { transaction });
  await entry.update({ status: "REVERSED" }, { transaction });

  return reversal;
}

async function resolveCoaForTx(tx, coaByCode, transaction) {
  const getAccountCoa = async (accId, fallbackCode) => {
    if (accId) {
      const acc = await FinanceAccount.findByPk(accId, { transaction });
      if (acc?.coa_account_id) return acc.coa_account_id;
    }
    return coaByCode.get(fallbackCode)?.id;
  };

  const amount = Number(tx.amount_paise || 0);
  const tax = Number(tx.tax_amount_paise || 0);
  const netBase = Math.max(0, amount - tax);
  const lines = [];

  if (tx.tx_type === "INCOME" || tx.tx_type === "CUSTOMER_PAYMENT") {
    const destCoa = await getAccountCoa(tx.destination_account_id || tx.source_account_id, "1001");
    lines.push({ coaAccountId: destCoa, debitPaise: amount, creditPaise: 0, memo: tx.description });
    if (tx.tx_type === "CUSTOMER_PAYMENT") {
      lines.push({ coaAccountId: coaByCode.get("1101").id, debitPaise: 0, creditPaise: amount, memo: "Customer receivable settled" });
    } else {
      const revCode = tx.category === "Delivery Charges" ? "4002" : tx.category === "Other Business Income" ? "4003" : "4001";
      if (netBase > 0) lines.push({ coaAccountId: coaByCode.get(revCode).id, debitPaise: 0, creditPaise: netBase, memo: tx.category });
      if (tax > 0) lines.push({ coaAccountId: coaByCode.get("2101").id, debitPaise: 0, creditPaise: tax, memo: "GST Output" });
    }
  } else if (tx.tx_type === "EXPENSE" || tx.tx_type === "SUPPLIER_PAYMENT") {
    const srcCoa = await getAccountCoa(tx.source_account_id, "1002");
    if (tx.tx_type === "SUPPLIER_PAYMENT") {
      lines.push({ coaAccountId: coaByCode.get("2001").id, debitPaise: amount, creditPaise: 0, memo: "Supplier payable settled" });
    } else {
      const cat = String(tx.category || "").toLowerCase();
      const expCode = cat.includes("salary")
        ? "5002"
        : cat.includes("rent")
        ? "5003"
        : cat.includes("electric") || cat.includes("water") || cat.includes("internet")
        ? "5004"
        : cat.includes("delivery") || cat.includes("fuel") || cat.includes("transport")
        ? "5005"
        : cat.includes("market") || cat.includes("advert")
        ? "5006"
        : cat.includes("bank")
        ? "5007"
        : "5008";
      if (netBase > 0) lines.push({ coaAccountId: coaByCode.get(expCode).id, debitPaise: netBase, creditPaise: 0, memo: tx.category });
      if (tax > 0) lines.push({ coaAccountId: coaByCode.get("2102").id, debitPaise: tax, creditPaise: 0, memo: "GST Input Credit" });
    }
    lines.push({ coaAccountId: srcCoa, debitPaise: 0, creditPaise: amount, memo: tx.party_name || "Expense payout" });
  } else if (tx.tx_type === "ACCOUNT_TRANSFER") {
    const srcCoa = await getAccountCoa(tx.source_account_id, "1001");
    const dstCoa = await getAccountCoa(tx.destination_account_id, "1002");
    if (srcCoa === dstCoa) {
      // Same CoA group: still balance with Cash/Bank clearing
      lines.push({ coaAccountId: dstCoa, debitPaise: amount, creditPaise: 0, memo: "Internal transfer in" });
      lines.push({ coaAccountId: srcCoa, debitPaise: 0, creditPaise: amount, memo: "Internal transfer out" });
    } else {
      lines.push({ coaAccountId: dstCoa, debitPaise: amount, creditPaise: 0, memo: "Internal transfer in" });
      lines.push({ coaAccountId: srcCoa, debitPaise: 0, creditPaise: amount, memo: "Internal transfer out" });
    }
  } else if (tx.tx_type === "REFUND" || tx.tx_type === "SALES_RETURN") {
    const srcCoa = await getAccountCoa(tx.source_account_id, "1002");
    lines.push({ coaAccountId: coaByCode.get("4001").id, debitPaise: amount, creditPaise: 0, memo: "Sales refund / return" });
    lines.push({ coaAccountId: srcCoa, debitPaise: 0, creditPaise: amount, memo: "Refund payout" });
  } else if (tx.tx_type === "OPENING_BALANCE") {
    const dstCoa = await getAccountCoa(tx.destination_account_id || tx.source_account_id, "1001");
    lines.push({ coaAccountId: dstCoa, debitPaise: amount, creditPaise: 0, memo: "Opening balance" });
    lines.push({ coaAccountId: coaByCode.get("3001").id, debitPaise: 0, creditPaise: amount, memo: "Owner Capital" });
  } else {
    const dstCoa = await getAccountCoa(tx.destination_account_id || tx.source_account_id, "1001");
    lines.push({ coaAccountId: dstCoa, debitPaise: amount, creditPaise: 0, memo: tx.description });
    lines.push({ coaAccountId: coaByCode.get("5008").id, debitPaise: 0, creditPaise: amount, memo: "Adjustment" });
  }

  return lines;
}

async function postFinanceTransaction(txId, userId, transaction, { enforceSegregation = true } = {}) {
  const tx = await FinanceTransaction.findByPk(txId, { transaction });
  if (!tx) throw new AppError("Transaction not found", 404, "TX_NOT_FOUND");
  if (["POSTED", "REVERSED", "CANCELLED"].includes(tx.status)) {
    throw new AppError(`Transaction is already ${tx.status}`, 400, "INVALID_TX_STATE");
  }
  if (enforceSegregation && tx.status === "PENDING_APPROVAL" && tx.created_by_id === userId) {
    throw new AppError("Segregation of duties: creator cannot approve their own transaction", 403, "SELF_APPROVAL_FORBIDDEN");
  }

  const { coaByCode } = await seedDefaultErpStructure(transaction);
  const amount = Number(tx.amount_paise || 0);

  // Update account balances atomically
  if (tx.tx_type === "INCOME" || tx.tx_type === "CUSTOMER_PAYMENT" || tx.tx_type === "OPENING_BALANCE") {
    const accId = tx.destination_account_id || tx.source_account_id;
    if (accId) {
      const acc = await FinanceAccount.findByPk(accId, { transaction });
      if (acc) await acc.update({ current_balance_paise: Number(acc.current_balance_paise) + amount }, { transaction });
    }
  } else if (tx.tx_type === "EXPENSE" || tx.tx_type === "SUPPLIER_PAYMENT" || tx.tx_type === "REFUND" || tx.tx_type === "SALES_RETURN") {
    const accId = tx.source_account_id;
    const payout = Number(tx.paid_amount_paise || tx.amount_paise || 0);
    if (accId && payout > 0) {
      const acc = await FinanceAccount.findByPk(accId, { transaction });
      if (acc) await acc.update({ current_balance_paise: Number(acc.current_balance_paise) - payout }, { transaction });
    }
  } else if (tx.tx_type === "ACCOUNT_TRANSFER") {
    if (!tx.source_account_id || !tx.destination_account_id || tx.source_account_id === tx.destination_account_id) {
      throw new AppError("Valid distinct source and destination accounts are required", 400, "INVALID_TRANSFER");
    }
    const src = await FinanceAccount.findByPk(tx.source_account_id, { transaction });
    const dst = await FinanceAccount.findByPk(tx.destination_account_id, { transaction });
    if (!src || !dst) throw new AppError("Account not found", 404, "ACCOUNT_NOT_FOUND");
    await src.update({ current_balance_paise: Number(src.current_balance_paise) - amount }, { transaction });
    await dst.update({ current_balance_paise: Number(dst.current_balance_paise) + amount }, { transaction });
  }

  const journalLines = await resolveCoaForTx(tx, coaByCode, transaction);
  await postBalancedJournalEntry({
    entryDate: tx.tx_date,
    description: `${tx.tx_number}: ${tx.description || tx.category}`,
    referenceType: "FINANCE_TX",
    referenceId: tx.id,
    lines: journalLines,
    userId,
    transaction,
  });

  await tx.update(
    {
      status: "POSTED",
      approved_by_id: tx.approved_by_id || userId,
      posted_by_id: userId,
      paid_amount_paise: tx.paid_amount_paise || tx.amount_paise,
    },
    { transaction }
  );

  return tx;
}

async function syncPlatformRecordsToErp(userId) {
  let syncedCount = 0;

  await sequelize.transaction(async (t) => {
    await seedDefaultErpStructure(t);
    const cashAcc = await FinanceAccount.findOne({ where: { account_type: "CASH" }, transaction: t });
    const bankAcc = await FinanceAccount.findOne({ where: { account_type: "BANK" }, transaction: t });
    const upiAcc = await FinanceAccount.findOne({ where: { account_type: "UPI" }, transaction: t });

    const [b2cOrders, b2bOrders, spos, refunds] = await Promise.all([
      Order.findAll({
        where: { order_status: "DELIVERED" },
        include: [{ model: Shop, as: "shop", attributes: ["id", "name"], required: false }],
        transaction: t,
      }),
      PurchaseOrder.findAll({
        where: { status: { [Op.in]: ["CONFIRMED", "PAID", "PICKING", "PACKED", "READY_FOR_DISPATCH", "READY_FOR_PICKUP", "IN_TRANSIT", "DELIVERED", "COLLECTED", "COMPLETED"] } },
        include: [{ model: Shop, as: "shop", attributes: ["id", "name"], required: false }],
        transaction: t,
      }),
      SupplierPurchaseOrder.findAll({
        where: { status: { [Op.in]: ["RECEIVED", "PARTIALLY_RECEIVED"] } },
        include: [{ model: Supplier, as: "supplier", attributes: ["id", "name"], required: false }],
        transaction: t,
      }),
      Refund.findAll({ where: { status: "PROCESSED" }, transaction: t }),
    ]);

    const upsertSyncTx = async (payload) => {
      const existing = await FinanceTransaction.findOne({ where: { idempotency_key: payload.idempotency_key }, transaction: t });
      if (existing) return;
      const created = await FinanceTransaction.create(payload, { transaction: t });
      await postFinanceTransaction(created.id, userId, t, { enforceSegregation: false });
      syncedCount++;
    };

    for (const o of b2cOrders) {
      const amountPaise = toPaise(o.total_amount || 0);
      if (amountPaise <= 0) continue;
      const isOnline = o.payment_method && o.payment_method !== "COD";
      await upsertSyncTx({
        tx_number: `FIN-B2C-${o.id}`,
        tx_date: new Date(o.createdAt || o.created_at || Date.now()).toISOString().slice(0, 10),
        tx_type: "INCOME",
        category: "Product Sales",
        reference_number: o.order_number || `ORD-${o.id}`,
        description: `B2C Retail Order ${o.order_number || o.id}`,
        amount_paise: amountPaise,
        paid_amount_paise: amountPaise,
        tax_amount_paise: toPaise(o.tax || 0),
        payment_method: isOnline ? "UPI" : "CASH",
        destination_account_id: isOnline ? upiAcc?.id : cashAcc?.id,
        party_type: "CUSTOMER",
        party_id: o.user_id,
        party_name: o.shop?.name || "Retail Customer",
        order_ref_type: "B2C_ORDER",
        order_ref_id: o.id,
        status: "APPROVED",
        created_by_id: userId,
        idempotency_key: `SYNC-B2C-${o.id}`,
      });
    }

    for (const po of b2bOrders) {
      const amountPaise = toPaise(po.total_amount || 0);
      if (amountPaise <= 0) continue;
      const isPaid = po.payment_status === "PAID";
      await upsertSyncTx({
        tx_number: `FIN-B2B-${po.id}`,
        tx_date: new Date(po.createdAt || po.created_at || Date.now()).toISOString().slice(0, 10),
        tx_type: "INCOME",
        category: "Product Sales",
        reference_number: po.po_number,
        description: `B2B Wholesale PO ${po.po_number}`,
        amount_paise: amountPaise,
        paid_amount_paise: isPaid ? amountPaise : 0,
        tax_amount_paise: toPaise(po.tax_amount || 0),
        payment_method: po.payment_method === "CREDIT" ? "CREDIT" : "BANK_TRANSFER",
        destination_account_id: bankAcc?.id,
        party_type: "SHOP",
        party_id: po.shop_id,
        party_name: po.shop?.name || `Shop #${po.shop_id}`,
        order_ref_type: "B2B_PO",
        order_ref_id: po.id,
        status: "APPROVED",
        created_by_id: userId,
        idempotency_key: `SYNC-B2B-${po.id}`,
      });
    }

    for (const spo of spos) {
      const amountPaise = toPaise(spo.total_amount || 0);
      if (amountPaise <= 0) continue;
      await upsertSyncTx({
        tx_number: `FIN-SPO-${spo.id}`,
        tx_date: new Date(spo.createdAt || spo.created_at || Date.now()).toISOString().slice(0, 10),
        tx_type: "EXPENSE",
        category: "Supplier Purchase",
        reference_number: spo.spo_number,
        description: `Supplier PO ${spo.spo_number}`,
        amount_paise: amountPaise,
        paid_amount_paise: amountPaise,
        payment_method: "BANK_TRANSFER",
        source_account_id: bankAcc?.id,
        party_type: "SUPPLIER",
        party_id: spo.supplier_id,
        party_name: spo.supplier?.name || `Supplier #${spo.supplier_id}`,
        order_ref_type: "SUPPLIER_PO",
        order_ref_id: spo.id,
        status: "APPROVED",
        created_by_id: userId,
        idempotency_key: `SYNC-SPO-${spo.id}`,
      });
    }

    for (const r of refunds) {
      const amountPaise = toPaise(r.amount || 0);
      if (amountPaise <= 0) continue;
      await upsertSyncTx({
        tx_number: `FIN-REF-${r.id}`,
        tx_date: new Date(r.createdAt || r.created_at || Date.now()).toISOString().slice(0, 10),
        tx_type: "REFUND",
        category: "Customer Refund",
        reference_number: `REF-${r.id}`,
        description: `Refund #${r.id} (${r.reason || "Order refund"})`,
        amount_paise: amountPaise,
        paid_amount_paise: amountPaise,
        payment_method: "BANK_TRANSFER",
        source_account_id: bankAcc?.id,
        party_type: "CUSTOMER",
        order_ref_type: "REFUND",
        order_ref_id: r.id,
        status: "APPROVED",
        created_by_id: userId,
        idempotency_key: `SYNC-REF-${r.id}`,
      });
    }
  });

  return { syncedCount };
}

async function computeStatementsFromLedger({ from, to } = {}) {
  const entryWhere = { status: "POSTED" };
  if (from || to) {
    entryWhere.entry_date = {};
    if (from) entryWhere.entry_date[Op.gte] = from;
    if (to) entryWhere.entry_date[Op.lte] = to;
  }

  const [accounts, lines] = await Promise.all([
    ChartOfAccount.findAll({ order: [["code", "ASC"]] }),
    JournalEntryLine.findAll({
      include: [{ model: JournalEntry, as: "journalEntry", where: entryWhere, attributes: ["id", "entry_date", "status"] }],
    }),
  ]);

  const aggMap = new Map();
  for (const l of lines) {
    const prev = aggMap.get(l.coa_account_id) || { debitPaise: 0, creditPaise: 0 };
    prev.debitPaise += Number(l.debit_paise || 0);
    prev.creditPaise += Number(l.credit_paise || 0);
    aggMap.set(l.coa_account_id, prev);
  }

  let tbTotalDebitPaise = 0;
  let tbTotalCreditPaise = 0;
  const trialBalance = accounts.map((acc) => {
    const a = aggMap.get(acc.id) || { debitPaise: 0, creditPaise: 0 };
    tbTotalDebitPaise += a.debitPaise;
    tbTotalCreditPaise += a.creditPaise;
    const netPaise = acc.normal_balance === "DEBIT" ? a.debitPaise - a.creditPaise : a.creditPaise - a.debitPaise;
    return {
      coaId: acc.id,
      code: acc.code,
      name: acc.name,
      accountGroup: acc.account_group,
      subType: acc.sub_type,
      debit: toRupees(a.debitPaise),
      credit: toRupees(a.creditPaise),
      balance: toRupees(netPaise),
      _netPaise: netPaise,
    };
  });

  const incomeRows = trialBalance.filter((r) => r.accountGroup === "INCOME");
  const expenseRows = trialBalance.filter((r) => r.accountGroup === "EXPENSE");
  const totalIncomePaise = incomeRows.reduce((s, r) => s + r._netPaise, 0);
  const totalExpensePaise = expenseRows.reduce((s, r) => s + r._netPaise, 0);
  const netProfitPaise = totalIncomePaise - totalExpensePaise;

  const assetRows = trialBalance.filter((r) => r.accountGroup === "ASSET");
  const liabilityRows = trialBalance.filter((r) => r.accountGroup === "LIABILITY");
  const equityRows = trialBalance.filter((r) => r.accountGroup === "EQUITY");

  const totalAssetsPaise = assetRows.reduce((s, r) => s + r._netPaise, 0);
  const totalLiabilitiesPaise = liabilityRows.reduce((s, r) => s + r._netPaise, 0);
  const baseEquityPaise = equityRows.reduce((s, r) => s + r._netPaise, 0);
  const totalEquityWithProfitPaise = baseEquityPaise + netProfitPaise;

  return {
    trialBalance: {
      rows: trialBalance.map(({ _netPaise, ...rest }) => rest),
      totalDebit: toRupees(tbTotalDebitPaise),
      totalCredit: toRupees(tbTotalCreditPaise),
      isBalanced: tbTotalDebitPaise === tbTotalCreditPaise,
    },
    pnl: {
      income: incomeRows.map(({ _netPaise, ...rest }) => rest),
      expenses: expenseRows.map(({ _netPaise, ...rest }) => rest),
      totalIncome: toRupees(totalIncomePaise),
      totalExpenses: toRupees(totalExpensePaise),
      netProfit: toRupees(netProfitPaise),
    },
    balanceSheet: {
      assets: assetRows.map(({ _netPaise, ...rest }) => rest),
      liabilities: liabilityRows.map(({ _netPaise, ...rest }) => rest),
      equity: [
        ...equityRows.map(({ _netPaise, ...rest }) => rest),
        { code: "3999", name: "Current Period Net Profit / (Loss)", accountGroup: "EQUITY", balance: toRupees(netProfitPaise) },
      ],
      totalAssets: toRupees(totalAssetsPaise),
      totalLiabilities: toRupees(totalLiabilitiesPaise),
      totalEquity: toRupees(totalEquityWithProfitPaise),
      totalLiabilitiesAndEquity: toRupees(totalLiabilitiesPaise + totalEquityWithProfitPaise),
      isBalanced: totalAssetsPaise === totalLiabilitiesPaise + totalEquityWithProfitPaise,
    },
  };
}

module.exports = {
  validateBalancedLines,
  seedDefaultErpStructure,
  postBalancedJournalEntry,
  reverseJournalEntry,
  postFinanceTransaction,
  syncPlatformRecordsToErp,
  computeStatementsFromLedger,
};
