"use client";

import React, { useEffect, useState } from "react";
import { ClipboardList, Send } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { ErrorBanner, EmptyState } from "../../../components/portal/PortalUI";

export default function WarehouseAuditPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [counts, setCounts] = useState({});
  const [reasons, setReasons] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submittingId, setSubmittingId] = useState(null);

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/warehouse/products?limit=100");
      if (res.data?.success) {
        const list = res.data.data?.products || [];
        setProducts(list);
        const init = {};
        list.forEach((p) => {
          init[p.id] = String(p.physicalQty);
        });
        setCounts(init);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load products for stock audit");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submitAuditDifference = async (p) => {
    const counted = Number(counts[p.id]);
    if (isNaN(counted) || counted < 0) {
      showToast("Enter a valid physical count (>= 0)", "error");
      return;
    }
    if (counted === p.physicalQty) {
      showToast("No difference between physical and system stock", "info");
      return;
    }
    try {
      setSubmittingId(p.id);
      await apiClient.post("/warehouse/adjustments", {
        productId: p.id,
        countedQty: counted,
        reason: reasons[p.id] || "Physical stock audit variance",
        notes: `Audit count: system=${p.physicalQty}, physical=${counted}`,
      });
      showToast(`Adjustment request submitted for ${p.name} (awaiting Manager approval)`, "success");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to submit adjustment request", "error");
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Physical Stock Audit</h1>
        <p className="text-xs text-[#6B7280]">
          Enter physical counts to compare against system stock and submit variances for Warehouse Manager approval
        </p>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading audit sheet...</div>
        ) : products.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No Products" description="No warehouse products to audit." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">Product / SKU</th>
                  <th className="p-3">System Phys</th>
                  <th className="p-3">Physical Count</th>
                  <th className="p-3">Difference</th>
                  <th className="p-3">Audit Reason</th>
                  <th className="p-3 text-right">Submit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {products.map((p) => {
                  const physCount = Number(counts[p.id] ?? p.physicalQty);
                  const diff = physCount - p.physicalQty;
                  return (
                    <tr key={p.id}>
                      <td className="p-3 font-bold text-[#191919] whitespace-nowrap">
                        {p.name}
                        <span className="block text-[10px] font-mono text-[#6B7280]">{p.sku || `#${p.id}`}</span>
                      </td>
                      <td className="p-3 font-black">{p.physicalQty}</td>
                      <td className="p-3">
                        <input
                          type="number"
                          min="0"
                          value={counts[p.id] ?? ""}
                          onChange={(e) => setCounts({ ...counts, [p.id]: e.target.value })}
                          className="w-24 px-2.5 py-1.5 rounded-lg bg-[#F8F8F8] border border-[#E5E7EB] font-bold"
                        />
                      </td>
                      <td className={`p-3 font-black ${diff === 0 ? "text-[#6B7280]" : diff > 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                        {diff > 0 ? `+${diff}` : diff}
                      </td>
                      <td className="p-3">
                        <input
                          placeholder="Reason if variance..."
                          value={reasons[p.id] || ""}
                          onChange={(e) => setReasons({ ...reasons, [p.id]: e.target.value })}
                          className="w-full min-w-[160px] px-2.5 py-1.5 rounded-lg bg-[#F8F8F8] border border-[#E5E7EB]"
                        />
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          disabled={diff === 0 || submittingId === p.id}
                          onClick={() => submitAuditDifference(p)}
                          className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                        >
                          <Send className="w-3 h-3" /> Request
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
