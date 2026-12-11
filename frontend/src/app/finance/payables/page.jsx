"use client";

import React, { useEffect, useState } from "react";
import { Truck, IndianRupee } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatCard, StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinancePayablesPage() {
  const { showToast } = useToast();
  const [data, setData] = useState({ supplierOrders: [], unpaidExpenses: [], aging: {} });
  const [accounts, setAccounts] = useState([]);
  const [sourceId, setSourceId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [payRes, accRes] = await Promise.all([
        apiClient.get("/finance-erp/payables"),
        apiClient.get("/finance-erp/accounts"),
      ]);
      if (payRes.data?.success) setData(payRes.data.data);
      const accs = accRes.data?.data?.accounts || [];
      setAccounts(accs);
      if (accs[0]?.id && !sourceId) setSourceId(String(accs[0].id));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load payables");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handlePaySupplier = async (spo) => {
    try {
      await apiClient.post("/finance-erp/payables/pay", {
        supplierId: spo.supplier_id,
        amount: Number(spo.total_amount || 0),
        sourceAccountId: sourceId ? Number(sourceId) : null,
        referenceNumber: spo.spo_number,
      });
      showToast(`Recorded supplier payment for ${spo.spo_number}`, "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Supplier payment failed", "error");
    }
  };

  const ag = data.aging || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919]">Supplier Payables &amp; Aging</h1>
          <p className="text-xs text-[#6B7280]">Track supplier bills, overdue aging buckets, and outgoing supplier payments</p>
        </div>
        <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="px-3 py-2 rounded-xl text-xs font-bold">
          {accounts.map((a) => <option key={a.id} value={a.id}>Pay from: {a.name}</option>)}
        </select>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <StatCard title="Current" value={`₹${Number(ag.current || 0).toLocaleString("en-IN")}`} tone="emerald" />
        <StatCard title="1-30 Days" value={`₹${Number(ag.days1_30 || 0).toLocaleString("en-IN")}`} tone="amber" />
        <StatCard title="31-60 Days" value={`₹${Number(ag.days31_60 || 0).toLocaleString("en-IN")}`} tone="amber" />
        <StatCard title="61-90 Days" value={`₹${Number(ag.days61_90 || 0).toLocaleString("en-IN")}`} tone="red" />
        <StatCard title="90+ Days" value={`₹${Number(ag.days90Plus || 0).toLocaleString("en-IN")}`} tone="red" />
      </div>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB]">
          <h2 className="text-sm font-black text-[#191919]">Supplier Purchase Orders ({data.supplierOrders.length})</h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading payables...</div>
        ) : data.supplierOrders.length === 0 ? (
          <EmptyState icon={Truck} title="No Supplier Orders" description="Supplier purchase orders appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">SPO #</th>
                  <th className="p-3">Supplier</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Pay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {data.supplierOrders.map((spo) => (
                  <tr key={spo.id}>
                    <td className="p-3 font-mono font-bold">{spo.spo_number}</td>
                    <td className="p-3 font-semibold">{spo.supplier?.name || "-"}</td>
                    <td className="p-3 font-black">₹{Number(spo.total_amount).toLocaleString("en-IN")}</td>
                    <td className="p-3"><StatusBadge status={spo.status} /></td>
                    <td className="p-3 text-right">
                      <button type="button" onClick={() => handlePaySupplier(spo)} className="px-3 py-1.5 rounded-xl bg-[#DC2626] text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                        <IndianRupee className="w-3 h-3" /> Record Payment
                      </button>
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
