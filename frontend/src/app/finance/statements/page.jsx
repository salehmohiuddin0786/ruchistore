"use client";

import React, { useEffect, useState } from "react";
import { Scale, Download, Printer, CheckCircle2, AlertTriangle } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceStatementsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("trial");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await apiClient.get(`/finance-erp/statements?${params.toString()}`);
      if (res.data?.success) setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load financial statements");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const exportExcel = async () => {
    try {
      const res = await apiClient.get("/finance-erp/export?type=trial_balance", { responseType: "blob" });
      const href = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = href;
      a.download = "ruchi_trial_balance.xlsx";
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      showToast("Export failed", "error");
    }
  };

  const tb = data?.trialBalance;
  const pnl = data?.pnl;
  const bs = data?.balanceSheet;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919]">Financial Statements</h1>
          <p className="text-xs text-[#6B7280]">Reconciled directly from posted double-entry General Ledger lines</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => window.print()} className="px-3.5 py-2 rounded-xl bg-white border border-[#191919]/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
          <button type="button" onClick={exportExcel} className="px-3.5 py-2 rounded-xl bg-[#191919] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5 text-[#16A34A]" /> Export Excel
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      <div className="ruchi-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "trial", label: "Trial Balance" },
            { id: "pnl", label: "Profit & Loss" },
            { id: "bs", label: "Balance Sheet" },
          ].map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${tab === t.id ? "bg-[#DC2626] text-white" : "bg-white border border-[#191919]/15"}`}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-2.5 py-1.5 rounded-xl" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-2.5 py-1.5 rounded-xl" />
          <button type="button" onClick={load} className="px-3 py-1.5 rounded-xl bg-[#191919] text-white font-bold cursor-pointer">Filter</button>
        </div>
      </div>

      {loading || !data ? (
        <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Computing ledger statements...</div>
      ) : tab === "trial" ? (
        <div className="ruchi-glass-card rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <span className="text-sm font-black flex items-center gap-2"><Scale className="w-4 h-4 text-[#DC2626]" /> Trial Balance</span>
            <span className={`px-3 py-1 rounded-full text-xs font-black inline-flex items-center gap-1 ${tb.isBalanced ? "bg-[#16A34A]/10 text-[#16A34A]" : "bg-[#DC2626]/10 text-[#DC2626]"}`}>
              {tb.isBalanced ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              Debit ₹{tb.totalDebit.toFixed(2)} / Credit ₹{tb.totalCredit.toFixed(2)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr><th className="p-3">Code</th><th className="p-3">Account</th><th className="p-3">Group</th><th className="p-3">Debit</th><th className="p-3">Credit</th><th className="p-3">Net Balance</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {tb.rows.map((r) => (
                  <tr key={r.coaId}>
                    <td className="p-3 font-mono font-bold">{r.code}</td>
                    <td className="p-3 font-bold">{r.name}</td>
                    <td className="p-3 text-[#6B7280]">{r.accountGroup}</td>
                    <td className="p-3">₹{r.debit.toFixed(2)}</td>
                    <td className="p-3">₹{r.credit.toFixed(2)}</td>
                    <td className="p-3 font-black">₹{r.balance.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "pnl" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="ruchi-glass-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-black text-[#16A34A]">Income (Total: ₹{pnl.totalIncome.toFixed(2)})</h2>
            {pnl.income.map((r) => (
              <div key={r.code} className="flex justify-between p-2 rounded-xl bg-[#F8F8F8]">
                <span className="font-semibold">{r.code} • {r.name}</span>
                <span className="font-black">₹{r.balance.toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div className="ruchi-glass-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-black text-[#DC2626]">Expenses (Total: ₹{pnl.totalExpenses.toFixed(2)})</h2>
            {pnl.expenses.map((r) => (
              <div key={r.code} className="flex justify-between p-2 rounded-xl bg-[#F8F8F8]">
                <span className="font-semibold">{r.code} • {r.name}</span>
                <span className="font-black">₹{r.balance.toFixed(2)}</span>
              </div>
            ))}
            <div className="pt-3 border-t border-[#E5E7EB] flex justify-between text-sm font-black">
              <span>Net Profit / (Loss)</span>
              <span className={pnl.netProfit >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}>₹{pnl.netProfit.toFixed(2)}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          <div className={`p-3 rounded-2xl font-black flex items-center justify-between ${bs.isBalanced ? "bg-[#16A34A]/10 text-[#16A34A]" : "bg-[#DC2626]/10 text-[#DC2626]"}`}>
            <span>Accounting Equation: Assets = Liabilities + Equity</span>
            <span>Assets ₹{bs.totalAssets.toFixed(2)} = L+E ₹{bs.totalLiabilitiesAndEquity.toFixed(2)}</span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="ruchi-glass-card rounded-2xl p-5 space-y-2">
              <h2 className="text-sm font-black">Assets (₹{bs.totalAssets.toFixed(2)})</h2>
              {bs.assets.map((r) => (
                <div key={r.code} className="flex justify-between p-2 rounded-xl bg-[#F8F8F8]">
                  <span>{r.code} • {r.name}</span><span className="font-black">₹{r.balance.toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="ruchi-glass-card rounded-2xl p-5 space-y-2">
              <h2 className="text-sm font-black">Liabilities &amp; Equity (₹{bs.totalLiabilitiesAndEquity.toFixed(2)})</h2>
              {[...bs.liabilities, ...bs.equity].map((r) => (
                <div key={r.code} className="flex justify-between p-2 rounded-xl bg-[#F8F8F8]">
                  <span>{r.code} • {r.name}</span><span className="font-black">₹{r.balance.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
