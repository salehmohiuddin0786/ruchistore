"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeftRight, Plus, CheckCircle2, XCircle, RotateCcw, Download, Search, X } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceTransactionsPage() {
  const { showToast } = useToast();
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [txType, setTxType] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    txDate: new Date().toISOString().slice(0, 10),
    txType: "INCOME",
    category: "Product Sales",
    amount: "",
    taxAmount: "0",
    paymentMethod: "CASH",
    sourceAccountId: "",
    destinationAccountId: "",
    partyName: "",
    referenceNumber: "",
    description: "",
    submitForApproval: false,
    autoPost: true,
  });

  const load = async (p = page) => {
    try {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ page: String(p), limit: "25" });
      if (search) params.set("search", search);
      if (txType) params.set("txType", txType);
      if (status) params.set("status", status);
      const [txRes, accRes] = await Promise.all([
        apiClient.get(`/finance-erp/transactions?${params.toString()}`),
        apiClient.get("/finance-erp/accounts"),
      ]);
      if (txRes.data?.success) {
        setTransactions(txRes.data.data?.transactions || []);
        setPagination(txRes.data.data?.pagination || { page: 1, totalPages: 1 });
      }
      if (accRes.data?.success) {
        const accs = accRes.data.data?.accounts || [];
        setAccounts(accs);
        if (accs[0]?.id && !form.sourceAccountId) {
          setForm((f) => ({ ...f, sourceAccountId: String(accs[0].id), destinationAccountId: String(accs[0].id) }));
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load transactions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
  }, [page, txType, status]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post("/finance-erp/transactions", form);
      showToast("Financial transaction recorded", "success");
      setModalOpen(false);
      load(1);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to create transaction", "error");
    }
  };

  const handleAction = async (id, action) => {
    try {
      const res = await apiClient.post(`/finance-erp/transactions/${id}/${action}`, { reason: `${action} by Finance` });
      showToast(res.data?.message || `Transaction ${action}ed`, "success");
      load(page);
    } catch (err) {
      showToast(err.response?.data?.message || `Failed to ${action} transaction`, "error");
    }
  };

  const exportExcel = async () => {
    try {
      const res = await apiClient.get("/finance-erp/export?type=transactions", { responseType: "blob" });
      const href = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = href;
      a.download = "ruchi_finance_transactions.xlsx";
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      showToast("Export failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919]">Central Transaction Ledger</h1>
          <p className="text-xs text-[#6B7280]">Unified double-entry transactions with approval workflow and immutable reversals</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportExcel} className="px-3.5 py-2 rounded-xl bg-[#191919] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5 text-[#16A34A]" /> Export Excel
          </button>
          <button type="button" onClick={() => setModalOpen(true)} className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> New Transaction
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => load(page)} />

      {/* Search & Filters */}
      <div className="ruchi-glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); load(1); }} className="lg:col-span-2 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search TX #, category, party, ref..." className="w-full pl-9 pr-3 py-2 rounded-xl text-xs" />
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#191919] text-white text-xs font-bold cursor-pointer">Go</button>
        </form>
        <select value={txType} onChange={(e) => { setTxType(e.target.value); setPage(1); }} className="px-3 py-2 rounded-xl text-xs font-semibold">
          <option value="">All Types</option>
          <option value="INCOME">Income</option>
          <option value="EXPENSE">Expense</option>
          <option value="CUSTOMER_PAYMENT">Customer Payment</option>
          <option value="SUPPLIER_PAYMENT">Supplier Payment</option>
          <option value="ACCOUNT_TRANSFER">Account Transfer</option>
          <option value="REFUND">Refund</option>
        </select>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-3 py-2 rounded-xl text-xs font-semibold">
          <option value="">All Statuses</option>
          <option value="POSTED">Posted</option>
          <option value="PENDING_APPROVAL">Pending Approval</option>
          <option value="DRAFT">Draft</option>
          <option value="REVERSED">Reversed</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {/* Table */}
      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading transactions...</div>
        ) : transactions.length === 0 ? (
          <EmptyState icon={ArrowLeftRight} title="No Transactions Found" description="Create a new financial transaction or sync orders from the Dashboard." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">TX # / Date</th>
                  <th className="p-3">Type / Category</th>
                  <th className="p-3">Party / Ref</th>
                  <th className="p-3">Method</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-[#F8F8F8]/70">
                    <td className="p-3 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#191919]">{t.tx_number}</span>
                      <span className="block text-[10px] text-[#6B7280]">{t.tx_date}</span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className="font-bold">{t.tx_type}</span>
                      <span className="block text-[10px] text-[#6B7280]">{t.category}</span>
                    </td>
                    <td className="p-3">
                      <span className="font-semibold">{t.party_name || "-"}</span>
                      {t.reference_number && <span className="block text-[10px] font-mono text-[#6B7280]">{t.reference_number}</span>}
                    </td>
                    <td className="p-3 text-[#6B7280] whitespace-nowrap">{t.payment_method}</td>
                    <td className="p-3 font-black whitespace-nowrap">₹{Number(t.amount).toLocaleString("en-IN")}</td>
                    <td className="p-3 whitespace-nowrap"><StatusBadge status={t.status} /></td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1">
                      {["DRAFT", "PENDING_APPROVAL", "APPROVED"].includes(t.status) && (
                        <>
                          <button type="button" onClick={() => handleAction(t.id, "approve")} title="Approve & Post" className="p-1.5 rounded-lg bg-[#16A34A]/10 text-[#16A34A] hover:bg-[#16A34A] hover:text-white cursor-pointer">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleAction(t.id, "reject")} title="Reject" className="p-1.5 rounded-lg bg-[#DC2626]/10 text-[#DC2626] hover:bg-[#DC2626] hover:text-white cursor-pointer">
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {t.status === "POSTED" && (
                        <button type="button" onClick={() => handleAction(t.id, "reverse")} title="Reverse Entry" className="p-1.5 rounded-lg bg-[#F59E0B]/15 text-[#B45309] hover:bg-[#F59E0B] hover:text-white cursor-pointer">
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#191919]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#191919]/20 rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="bg-gradient-to-r from-[#191919] to-[#DC2626] text-white px-5 py-4 flex items-center justify-between">
              <h2 className="text-sm font-black">Record Financial Transaction</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-xl bg-white/10 text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Type</label>
                  <select value={form.txType} onChange={(e) => setForm({ ...form, txType: e.target.value })} className="w-full px-3 py-2 rounded-xl">
                    <option value="INCOME">Income</option>
                    <option value="EXPENSE">Expense</option>
                    <option value="CUSTOMER_PAYMENT">Customer Payment</option>
                    <option value="SUPPLIER_PAYMENT">Supplier Payment</option>
                    <option value="REFUND">Refund</option>
                    <option value="ADJUSTMENT">Adjustment</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Date</label>
                  <input type="date" required value={form.txDate} onChange={(e) => setForm({ ...form, txDate: e.target.value })} className="w-full px-3 py-2 rounded-xl" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Category *</label>
                  <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 rounded-xl" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Amount (₹) *</label>
                  <input type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 rounded-xl font-bold" />
                </div>
                <div>
                  <label className="block font-bold mb-1">GST / Tax (₹)</label>
                  <input type="number" step="0.01" min="0" value={form.taxAmount} onChange={(e) => setForm({ ...form, taxAmount: e.target.value })} className="w-full px-3 py-2 rounded-xl" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Account</label>
                  <select
                    value={form.txType === "INCOME" || form.txType === "CUSTOMER_PAYMENT" ? form.destinationAccountId : form.sourceAccountId}
                    onChange={(e) => setForm({ ...form, sourceAccountId: e.target.value, destinationAccountId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name} ({a.account_type})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Party Name</label>
                  <input value={form.partyName} onChange={(e) => setForm({ ...form, partyName: e.target.value })} placeholder="Vendor / Customer" className="w-full px-3 py-2 rounded-xl" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Reference #</label>
                  <input value={form.referenceNumber} onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })} placeholder="Invoice / Receipt #" className="w-full px-3 py-2 rounded-xl" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Description</label>
                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-xl" />
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input type="checkbox" checked={form.submitForApproval} onChange={(e) => setForm({ ...form, submitForApproval: e.target.checked, autoPost: !e.target.checked })} />
                  Submit for Approval (Segregation of Duties)
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl bg-[#F8F8F8] border border-[#191919]/20 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold cursor-pointer">Save Transaction</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
