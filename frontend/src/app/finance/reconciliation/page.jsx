"use client";

import React, { useEffect, useState } from "react";
import { CheckSquare, Plus } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceReconciliationPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [matchTxMap, setMatchTxMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ financeAccountId: "", statementDate: new Date().toISOString().slice(0, 10), referenceNumber: "", description: "", amount: "", direction: "CREDIT" });

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [recRes, accRes, txRes] = await Promise.all([
        apiClient.get("/finance-erp/reconciliation"),
        apiClient.get("/finance-erp/accounts"),
        apiClient.get("/finance-erp/transactions?status=POSTED&limit=100"),
      ]);
      setItems(recRes.data?.data?.items || []);
      const accs = accRes.data?.data?.accounts || [];
      setAccounts(accs);
      if (accs[0]?.id && !form.financeAccountId) setForm((f) => ({ ...f, financeAccountId: String(accs[0].id) }));
      setTransactions(txRes.data?.data?.transactions || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load bank reconciliation");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post("/finance-erp/reconciliation", form);
      showToast("Statement line added", "success");
      setForm((f) => ({ ...f, referenceNumber: "", description: "", amount: "" }));
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to add statement line", "error");
    }
  };

  const handleMatch = async (itemId) => {
    const txId = matchTxMap[itemId];
    if (!txId) return showToast("Select a matching ledger transaction", "error");
    try {
      await apiClient.post(`/finance-erp/reconciliation/${itemId}/match`, { transactionId: Number(txId) });
      showToast("Statement line matched & reconciled", "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Match failed (amount must match)", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Bank Reconciliation</h1>
        <p className="text-xs text-[#6B7280]">Record bank statement lines and match them strictly by exact amount against posted ledger transactions</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <form onSubmit={handleAdd} className="ruchi-glass-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end text-xs">
        <div>
          <label className="block font-bold mb-1">Bank Account</label>
          <select value={form.financeAccountId} onChange={(e) => setForm({ ...form, financeAccountId: e.target.value })} className="w-full px-3 py-2 rounded-xl">
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block font-bold mb-1">Statement Date</label>
          <input type="date" value={form.statementDate} onChange={(e) => setForm({ ...form, statementDate: e.target.value })} className="w-full px-3 py-2 rounded-xl" />
        </div>
        <div>
          <label className="block font-bold mb-1">Direction</label>
          <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })} className="w-full px-3 py-2 rounded-xl">
            <option value="CREDIT">Credit (+)</option>
            <option value="DEBIT">Debit (-)</option>
          </select>
        </div>
        <div>
          <label className="block font-bold mb-1">Amount (₹) *</label>
          <input type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 rounded-xl font-bold" />
        </div>
        <div>
          <label className="block font-bold mb-1">Description *</label>
          <input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="NEFT / UTR Ref" className="w-full px-3 py-2 rounded-xl" />
        </div>
        <button type="submit" className="py-2.5 px-4 rounded-xl bg-[#DC2626] text-white font-extrabold flex items-center justify-center gap-1 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Add Line
        </button>
      </form>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading reconciliation items...</div>
        ) : items.length === 0 ? (
          <EmptyState icon={CheckSquare} title="No Statement Lines" description="Add a bank statement line above to begin reconciling." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">Date / Account</th>
                  <th className="p-3">Description</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Match Transaction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="p-3 whitespace-nowrap">
                      <span className="font-bold">{item.statement_date}</span>
                      <span className="block text-[10px] text-[#6B7280]">{item.financeAccount?.name}</span>
                    </td>
                    <td className="p-3">{item.description}</td>
                    <td className="p-3 font-black">₹{Number(item.amount).toLocaleString("en-IN")} ({item.direction})</td>
                    <td className="p-3"><StatusBadge status={item.status} /></td>
                    <td className="p-3 text-right">
                      {item.status === "UNMATCHED" ? (
                        <div className="inline-flex items-center gap-2">
                          <select value={matchTxMap[item.id] || ""} onChange={(e) => setMatchTxMap({ ...matchTxMap, [item.id]: e.target.value })} className="px-2 py-1 rounded-lg text-xs max-w-[180px]">
                            <option value="">Select TX...</option>
                            {transactions.map((t) => (
                              <option key={t.id} value={t.id}>{t.tx_number} (₹{t.amount})</option>
                            ))}
                          </select>
                          <button type="button" onClick={() => handleMatch(item.id)} className="px-3 py-1 rounded-lg bg-[#16A34A] text-white font-bold cursor-pointer">Match</button>
                        </div>
                      ) : (
                        <span className="font-mono text-[#16A34A] font-bold">Matched TX #{item.matched_transaction_id}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
