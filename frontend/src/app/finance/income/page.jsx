"use client";

import React, { useEffect, useState } from "react";
import { TrendingUp, Plus } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

const INCOME_CATEGORIES = ["Product Sales", "Delivery Charges", "Service Income", "Other Business Income", "Miscellaneous Income"];

export default function FinanceIncomePage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ category: "Other Business Income", amount: "", taxAmount: "0", destinationAccountId: "", paymentMethod: "BANK_TRANSFER", description: "" });

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [txRes, accRes] = await Promise.all([
        apiClient.get("/finance-erp/transactions?txType=INCOME&limit=50"),
        apiClient.get("/finance-erp/accounts"),
      ]);
      setRows(txRes.data?.data?.transactions || []);
      const accs = accRes.data?.data?.accounts || [];
      setAccounts(accs);
      if (accs[0]?.id && !form.destinationAccountId) setForm((f) => ({ ...f, destinationAccountId: String(accs[0].id) }));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load income records");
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
      await apiClient.post("/finance-erp/transactions", { ...form, txType: "INCOME", autoPost: true });
      showToast("Income recorded & posted to ledger", "success");
      setForm((f) => ({ ...f, amount: "", description: "" }));
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to record income", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Income &amp; Sales Collections</h1>
        <p className="text-xs text-[#6B7280]">Track synchronized B2C/B2B sales and record other business income</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <form onSubmit={handleAdd} className="ruchi-glass-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end text-xs">
        <div>
          <label className="block font-bold mb-1">Category</label>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 rounded-xl">
            {INCOME_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="block font-bold mb-1">Amount (₹) *</label>
          <input type="number" step="0.01" min="1" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 rounded-xl font-bold" />
        </div>
        <div>
          <label className="block font-bold mb-1">Deposit To</label>
          <select value={form.destinationAccountId} onChange={(e) => setForm({ ...form, destinationAccountId: e.target.value })} className="w-full px-3 py-2 rounded-xl">
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div className="lg:col-span-2">
          <label className="block font-bold mb-1">Description</label>
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Income note..." className="w-full px-3 py-2 rounded-xl" />
        </div>
        <button type="submit" className="py-2.5 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold flex items-center justify-center gap-1 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Add Income
        </button>
      </form>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading income ledger...</div>
        ) : rows.length === 0 ? (
          <EmptyState icon={TrendingUp} title="No Income Entries" description="Sync platform sales or add manual income above." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">TX #</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Party / Ref</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 font-mono font-bold">{r.tx_number}</td>
                    <td className="p-3 text-[#6B7280]">{r.tx_date}</td>
                    <td className="p-3 font-semibold">{r.category}</td>
                    <td className="p-3 text-[#6B7280]">{r.party_name || r.reference_number || "-"}</td>
                    <td className="p-3 font-black text-[#16A34A]">+₹{Number(r.amount).toLocaleString("en-IN")}</td>
                    <td className="p-3"><StatusBadge status={r.status} /></td>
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
