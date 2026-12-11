"use client";

import React, { useEffect, useState } from "react";
import { Receipt, Plus, CheckCircle2, XCircle } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

const EXPENSE_CATEGORIES = [
  "Rent",
  "Employee Salaries",
  "Electricity",
  "Water",
  "Internet",
  "Transportation",
  "Delivery Expenses",
  "Packaging",
  "Marketing",
  "Maintenance",
  "Warehouse Expenses",
  "Fuel",
  "Bank Charges",
  "Taxes and Fees",
  "Miscellaneous",
];

export default function FinanceExpensesPage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    category: "Rent",
    amount: "",
    taxAmount: "0",
    sourceAccountId: "",
    partyName: "",
    dueDate: "",
    isRecurring: false,
    description: "",
    submitForApproval: true,
  });

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [txRes, accRes] = await Promise.all([
        apiClient.get("/finance-erp/transactions?txType=EXPENSE&limit=50"),
        apiClient.get("/finance-erp/accounts"),
      ]);
      setRows(txRes.data?.data?.transactions || []);
      const accs = accRes.data?.data?.accounts || [];
      setAccounts(accs);
      if (accs[0]?.id && !form.sourceAccountId) setForm((f) => ({ ...f, sourceAccountId: String(accs[0].id) }));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load expenses");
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
      await apiClient.post("/finance-erp/transactions", {
        ...form,
        txType: "EXPENSE",
        autoPost: !form.submitForApproval,
      });
      showToast("Expense submitted", "success");
      setForm((f) => ({ ...f, amount: "", partyName: "", description: "" }));
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to submit expense", "error");
    }
  };

  const handleReview = async (id, action) => {
    try {
      await apiClient.post(`/finance-erp/transactions/${id}/${action}`, {});
      showToast(`Expense ${action}ed`, "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || `Unable to ${action} expense`, "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Expense Management &amp; Approvals</h1>
        <p className="text-xs text-[#6B7280]">Track operating expenses, GST input credit, recurring bills, and segregation-of-duties approvals</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <form onSubmit={handleAdd} className="ruchi-glass-card rounded-2xl p-5 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block font-bold mb-1">Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 rounded-xl">
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">Amount (₹) *</label>
            <input type="number" step="0.01" min="1" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 rounded-xl font-bold" />
          </div>
          <div>
            <label className="block font-bold mb-1">GST Input (₹)</label>
            <input type="number" step="0.01" min="0" value={form.taxAmount} onChange={(e) => setForm({ ...form, taxAmount: e.target.value })} className="w-full px-3 py-2 rounded-xl" />
          </div>
          <div>
            <label className="block font-bold mb-1">Pay From</label>
            <select value={form.sourceAccountId} onChange={(e) => setForm({ ...form, sourceAccountId: e.target.value })} className="w-full px-3 py-2 rounded-xl">
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">Vendor</label>
            <input value={form.partyName} onChange={(e) => setForm({ ...form, partyName: e.target.value })} placeholder="Vendor name" className="w-full px-3 py-2 rounded-xl" />
          </div>
          <div>
            <label className="block font-bold mb-1">Due Date</label>
            <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="w-full px-3 py-2 rounded-xl" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input type="checkbox" checked={form.isRecurring} onChange={(e) => setForm({ ...form, isRecurring: e.target.checked })} />
              Recurring Monthly Expense
            </label>
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input type="checkbox" checked={form.submitForApproval} onChange={(e) => setForm({ ...form, submitForApproval: e.target.checked })} />
              Require Approval Workflow
            </label>
          </div>
          <button type="submit" className="py-2.5 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Record Expense
          </button>
        </div>
      </form>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading expenses...</div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Receipt} title="No Expenses Recorded" description="Add an operating expense above." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">TX #</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Vendor</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 font-mono font-bold">{r.tx_number}</td>
                    <td className="p-3 text-[#6B7280]">{r.tx_date}</td>
                    <td className="p-3 font-semibold">{r.category}</td>
                    <td className="p-3 text-[#6B7280]">{r.party_name || "-"}</td>
                    <td className="p-3 font-black text-[#DC2626]">₹{Number(r.amount).toLocaleString("en-IN")}</td>
                    <td className="p-3"><StatusBadge status={r.status} /></td>
                    <td className="p-3 text-right space-x-1">
                      {["PENDING_APPROVAL", "DRAFT"].includes(r.status) && (
                        <>
                          <button type="button" onClick={() => handleReview(r.id, "approve")} className="p-1.5 rounded-lg bg-[#16A34A]/10 text-[#16A34A] cursor-pointer"><CheckCircle2 className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => handleReview(r.id, "reject")} className="p-1.5 rounded-lg bg-[#DC2626]/10 text-[#DC2626] cursor-pointer"><XCircle className="w-3.5 h-3.5" /></button>
                        </>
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
