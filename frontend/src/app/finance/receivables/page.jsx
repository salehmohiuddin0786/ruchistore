"use client";

import React, { useEffect, useState } from "react";
import { CreditCard, CheckCircle2 } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceReceivablesPage() {
  const { showToast } = useToast();
  const [data, setData] = useState({ creditAccounts: [], openReceivables: [] });
  const [accounts, setAccounts] = useState([]);
  const [destId, setDestId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [recRes, accRes] = await Promise.all([
        apiClient.get("/finance-erp/receivables"),
        apiClient.get("/finance-erp/accounts"),
      ]);
      if (recRes.data?.success) setData(recRes.data.data);
      const accs = accRes.data?.data?.accounts || [];
      setAccounts(accs);
      if (accs[0]?.id && !destId) setDestId(String(accs[0].id));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load receivables");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCollect = async (po) => {
    try {
      await apiClient.post("/finance-erp/receivables/collect", {
        shopId: po.shop_id,
        poId: po.id,
        amount: Number(po.total_amount || 0),
        destinationAccountId: destId ? Number(destId) : null,
      });
      showToast(`Collected ₹${po.total_amount} for ${po.po_number}`, "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Collection failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919]">Customer &amp; Shop Receivables</h1>
          <p className="text-xs text-[#6B7280]">Track credit sales, unpaid B2B purchase orders, and record collections</p>
        </div>
        <select value={destId} onChange={(e) => setDestId(e.target.value)} className="px-3 py-2 rounded-xl text-xs font-bold">
          {accounts.map((a) => <option key={a.id} value={a.id}>Deposit to: {a.name}</option>)}
        </select>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB]">
          <h2 className="text-sm font-black text-[#191919]">Open Unpaid Wholesale Invoices ({data.openReceivables.length})</h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading receivables...</div>
        ) : data.openReceivables.length === 0 ? (
          <EmptyState icon={CreditCard} title="No Open Receivables" description="All B2B wholesale invoices are settled." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">PO #</th>
                  <th className="p-3">Shop</th>
                  <th className="p-3">Total Amount</th>
                  <th className="p-3">Payment Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {data.openReceivables.map((po) => (
                  <tr key={po.id}>
                    <td className="p-3 font-mono font-bold">{po.po_number}</td>
                    <td className="p-3 font-semibold">{po.shop?.name || `Shop #${po.shop_id}`}</td>
                    <td className="p-3 font-black">₹{Number(po.total_amount).toLocaleString("en-IN")}</td>
                    <td className="p-3"><StatusBadge status={po.payment_status} /></td>
                    <td className="p-3 text-right">
                      <button type="button" onClick={() => handleCollect(po)} className="px-3 py-1.5 rounded-xl bg-[#16A34A] text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Record Collection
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
