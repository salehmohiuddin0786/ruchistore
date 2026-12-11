"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  IndianRupee,
  TrendingUp,
  CreditCard,
  RefreshCw,
  Download,
  Wallet,
  Landmark,
  Clock,
  ArrowUpRight,
  Receipt,
  Layers,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatCard, StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

const PRESETS = [
  { id: "all", label: "All Time" },
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "this_month", label: "This Month" },
  { id: "prev_month", label: "Prev Month" },
  { id: "fy", label: "This FY" },
];

export default function FinanceDashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [preset, setPreset] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const loadDashboard = async (p = preset, f = fromDate, t = toDate) => {
    try {
      setLoading(true);
      setErrorMsg("");
      const params = new URLSearchParams({ preset: p });
      if (f) params.set("from", f);
      if (t) params.set("to", t);
      const res = await apiClient.get(`/finance-erp/dashboard?${params.toString()}`);
      if (res.data?.success) setData(res.data.data);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to load Finance ERP dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleSync = async () => {
    try {
      setSyncing(true);
      const res = await apiClient.post("/finance-erp/sync");
      if (res.data?.success) {
        showToast(res.data.message || "Platform records synchronized", "success");
        loadDashboard();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Sync failed", "error");
    } finally {
      setSyncing(false);
    }
  };

  const handleExportExcel = async () => {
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

  const k = data?.kpis || {};
  const charts = data?.charts || {};
  const maxDaily = Math.max(...(charts.dailySeries || []).map((d) => Math.max(d.revenue, d.expense)), 1);

  return (
    <div className="space-y-6">
      {/* FinTech Hero Header */}
      <div className="rounded-3xl bg-gradient-to-r from-[#191919] via-[#191919] to-[#DC2626] text-white p-5 sm:p-6 shadow-xl border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-black uppercase tracking-widest text-white/90">
            Double-Entry Financial ERP
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-2 tracking-tight">Finance Command Center</h1>
          <p className="text-xs text-white/75 mt-1">
            Synchronized B2C &amp; B2B revenue, double-entry ledger, cash/bank balances, and GST compliance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="px-4 py-2.5 rounded-xl bg-white text-[#191919] hover:bg-[#F8F8F8] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Layers className={`w-3.5 h-3.5 text-[#DC2626] ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync Orders & Purchases"}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] border border-white/20 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Excel
          </button>
          <button
            type="button"
            onClick={() => loadDashboard()}
            className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Date Filter Bar */}
      <div className="ruchi-glass-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPreset(p.id);
                setFromDate("");
                setToDate("");
                loadDashboard(p.id, "", "");
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                preset === p.id && !fromDate ? "bg-[#DC2626] text-white" : "bg-white border border-[#191919]/15 text-[#191919] hover:bg-[#F8F8F8]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold"
          />
          <button
            type="button"
            onClick={() => loadDashboard("custom", fromDate, toDate)}
            className="px-3 py-1.5 rounded-xl bg-[#191919] text-white text-xs font-bold cursor-pointer"
          >
            Apply
          </button>
        </div>
      </div>

      <ErrorBanner message={errorMsg} onRetry={() => loadDashboard()} />

      {/* 8 KPI Cards */}
      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl ruchi-glass-card animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link href="/finance/income"><StatCard title="Total Revenue" value={`₹${Number(k.totalRevenue || 0).toLocaleString("en-IN")}`} subtitle="Posted income" icon={IndianRupee} tone="emerald" /></Link>
          <Link href="/finance/expenses"><StatCard title="Total Expenses" value={`₹${Number(k.totalExpenses || 0).toLocaleString("en-IN")}`} subtitle={`${k.pendingApprovals || 0} pending approvals`} icon={Receipt} tone="red" /></Link>
          <Link href="/finance/statements"><StatCard title="Gross Profit" value={`₹${Number(k.grossProfit || 0).toLocaleString("en-IN")}`} subtitle="Revenue minus expenses" icon={TrendingUp} tone="blue" /></Link>
          <Link href="/finance/statements"><StatCard title="Ledger Net Profit" value={`₹${Number(k.netProfit || 0).toLocaleString("en-IN")}`} subtitle="Double-entry P&L" icon={ArrowUpRight} tone="emerald" /></Link>
          <Link href="/finance/accounts"><StatCard title="Cash Balance" value={`₹${Number(k.cashBalance || 0).toLocaleString("en-IN")}`} subtitle="Physical cash registers" icon={Wallet} tone="slate" /></Link>
          <Link href="/finance/accounts"><StatCard title="Bank & UPI Balance" value={`₹${Number(k.bankBalance || 0).toLocaleString("en-IN")}`} subtitle="Bank & gateway accounts" icon={Landmark} tone="blue" /></Link>
          <Link href="/finance/receivables"><StatCard title="Accounts Receivable" value={`₹${Number(k.accountsReceivable || 0).toLocaleString("en-IN")}`} subtitle="B2B shop credit used" icon={CreditCard} tone="amber" /></Link>
          <Link href="/finance/payables"><StatCard title="Accounts Payable" value={`₹${Number(k.accountsPayable || 0).toLocaleString("en-IN")}`} subtitle="Payouts & supplier POs" icon={Clock} tone="red" /></Link>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ruchi-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#191919]">Revenue vs Expenses (Daily Trend)</h2>
            <Link href="/finance/transactions" className="text-xs font-bold text-[#DC2626] hover:underline">
              All Transactions →
            </Link>
          </div>
          {(charts.dailySeries || []).length === 0 ? (
            <p className="text-xs text-[#6B7280] py-8 text-center">Click "Sync Orders &amp; Purchases" or post a transaction to view trends.</p>
          ) : (
            <div className="space-y-3">
              {charts.dailySeries.map((d) => (
                <div key={d.date} className="space-y-1 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>{d.date}</span>
                    <span>
                      <span className="text-[#16A34A] font-bold">+₹{d.revenue.toLocaleString("en-IN")}</span> /{" "}
                      <span className="text-[#DC2626] font-bold">-₹{d.expense.toLocaleString("en-IN")}</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="h-2 rounded-full bg-[#F8F8F8] overflow-hidden">
                      <div className="h-full bg-[#16A34A] rounded-full" style={{ width: `${Math.max(4, Math.round((d.revenue / maxDaily) * 100))}%` }} />
                    </div>
                    <div className="h-2 rounded-full bg-[#F8F8F8] overflow-hidden">
                      <div className="h-full bg-[#DC2626] rounded-full" style={{ width: `${Math.max(4, Math.round((d.expense / maxDaily) * 100))}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ruchi-glass-card rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-black text-[#191919]">Sales Payment Methods &amp; Expense Categories</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <p className="font-black uppercase text-[10px] text-[#6B7280]">Payment Methods</p>
              {(charts.paymentMethods || []).length === 0 ? (
                <p className="text-[#6B7280]">No posted sales yet.</p>
              ) : (
                charts.paymentMethods.map((m) => (
                  <div key={m.method} className="flex justify-between p-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
                    <span className="font-bold">{m.method}</span>
                    <span className="font-black text-[#16A34A]">₹{m.amount.toLocaleString("en-IN")}</span>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-2">
              <p className="font-black uppercase text-[10px] text-[#6B7280]">Top Expense Categories</p>
              {(charts.expenseCategories || []).length === 0 ? (
                <p className="text-[#6B7280]">No posted expenses yet.</p>
              ) : (
                charts.expenseCategories.map((c) => (
                  <div key={c.category} className="flex justify-between p-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
                    <span className="font-bold truncate">{c.category}</span>
                    <span className="font-black text-[#DC2626]">₹{c.amount.toLocaleString("en-IN")}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Ledger Transactions */}
      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E5E7EB] flex items-center justify-between">
          <h2 className="text-sm font-black text-[#191919]">Recent Financial Transactions</h2>
          <Link href="/finance/transactions" className="text-xs font-bold text-[#DC2626] hover:underline">
            Manage All →
          </Link>
        </div>
        {(data?.recentTransactions || []).length === 0 ? (
          <EmptyState icon={IndianRupee} title="No Transactions Yet" description="Click 'Sync Orders & Purchases' or create a transaction to populate the ledger." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">TX #</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Type / Category</th>
                  <th className="p-3">Party</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {data.recentTransactions.map((t) => (
                  <tr key={t.id} className="hover:bg-[#F8F8F8]/70">
                    <td className="p-3 font-mono font-bold whitespace-nowrap">{t.tx_number}</td>
                    <td className="p-3 text-[#6B7280] whitespace-nowrap">{t.tx_date}</td>
                    <td className="p-3">
                      <span className="font-bold text-[#191919]">{t.tx_type}</span>
                      <span className="block text-[10px] text-[#6B7280]">{t.category}</span>
                    </td>
                    <td className="p-3 text-[#6B7280] whitespace-nowrap">{t.party_name || "-"}</td>
                    <td className="p-3 font-black whitespace-nowrap">₹{Number(t.amount || 0).toLocaleString("en-IN")}</td>
                    <td className="p-3 whitespace-nowrap"><StatusBadge status={t.status} /></td>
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
