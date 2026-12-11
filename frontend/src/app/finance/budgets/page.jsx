"use client";

import React, { useEffect, useState } from "react";
import { Target, Plus } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceBudgetsPage() {
  const { showToast } = useToast();
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", category: "Rent", department: "Operations", periodType: "MONTHLY", periodKey: new Date().toISOString().slice(0, 7), limit: "", warningThresholdPct: 80 });

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/finance-erp/budgets");
      if (res.data?.success) setBudgets(res.data.data?.budgets || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load budgets");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post("/finance-erp/budgets", form);
      showToast("Budget created", "success");
      setForm((f) => ({ ...f, name: "", limit: "" }));
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to create budget", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Budgets &amp; Expense Limits</h1>
        <p className="text-xs text-[#6B7280]">Track monthly/annual department budgets against actual posted expenses</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <form onSubmit={handleCreate} className="ruchi-glass-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs">
        <input required placeholder="Budget Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl" />
        <input required placeholder="Expense Category *" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 rounded-xl" />
        <input required placeholder="Period (YYYY-MM)" value={form.periodKey} onChange={(e) => setForm({ ...form, periodKey: e.target.value })} className="px-3 py-2 rounded-xl font-mono" />
        <input type="number" required min="1" placeholder="Limit (₹) *" value={form.limit} onChange={(e) => setForm({ ...form, limit: e.target.value })} className="px-3 py-2 rounded-xl font-bold" />
        <button type="submit" className="py-2.5 px-4 rounded-xl bg-[#DC2626] text-white font-extrabold flex items-center justify-center gap-1 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Add Budget
        </button>
      </form>

      {loading ? (
        <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading budgets...</div>
      ) : budgets.length === 0 ? (
        <EmptyState icon={Target} title="No Budgets Configured" description="Create a monthly category budget above to monitor utilization." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgets.map((b) => (
            <div key={b.id} className="ruchi-glass-card rounded-2xl p-5 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-black text-sm">{b.name} ({b.period_key})</span>
                <span className={`px-2.5 py-0.5 rounded-full font-black ${b.isOverThreshold ? "bg-[#DC2626]/10 text-[#DC2626]" : "bg-[#16A34A]/10 text-[#16A34A]"}`}>
                  {b.utilizationPct}% used
                </span>
              </div>
              <p className="text-[#6B7280]">{b.category} • {b.department}</p>
              <div className="h-2.5 rounded-full bg-[#F8F8F8] border border-[#E5E7EB] overflow-hidden">
                <div className={`h-full rounded-full ${b.isOverThreshold ? "bg-[#DC2626]" : "bg-[#16A34A]"}`} style={{ width: `${Math.min(100, b.utilizationPct)}%` }} />
              </div>
              <div className="flex justify-between font-bold">
                <span>Actual: ₹{b.actual.toLocaleString("en-IN")}</span>
                <span>Limit: ₹{b.limit.toLocaleString("en-IN")}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
