"use client";

import React, { useState, useEffect } from "react";
import { Search, Layers, RefreshCw } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function WarehouseInventoryPage() {
  const { showToast } = useToast();
  const [balances, setBalances] = useState([]);
  const [movements, setMovements] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const [whRes, movRes] = await Promise.all([
        apiClient.get("/warehouse/dashboard"),
        apiClient.get("/inventory/movements?limit=20").catch(() => null),
      ]);
      setBalances(whRes.data?.data?.balances || []);
      setMovements(movRes?.data?.data?.movements || []);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to load warehouse inventory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAdjust = async (balanceId, movementType) => {
    try {
      const res = await apiClient.post("/inventory/adjust", {
        balanceId,
        movementType,
        quantity: 5,
        notes: `Warehouse ${movementType} (+5)`,
      });
      if (res.data?.success) {
        showToast("Stock movement recorded", "success");
        loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Adjustment failed", "error");
    }
  };

  const filtered = balances.filter(
    (b) =>
      b.product?.name?.toLowerCase().includes(search.toLowerCase()) ||
      b.product?.sku?.toLowerCase().includes(search.toLowerCase()) ||
      b.batch_number?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Warehouse Inventory &amp; Ledger</h1>
          <p className="text-xs text-slate-600">Search by product or batch, inspect available/damaged stock, and review movements.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, name, batch..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#191919]/25 text-xs"
            />
          </div>
          <button type="button" onClick={loadData} className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <ErrorBanner message={errorMsg} onRetry={loadData} />

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-xs text-slate-500">Loading warehouse stock...</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Layers} title="No warehouse balances" description="Post a Goods Receipt (GRN) to add inventory to a warehouse." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Batch / Expiry</th>
                  <th className="py-3 px-4">Physical</th>
                  <th className="py-3 px-4">Damaged</th>
                  <th className="py-3 px-4">Available</th>
                  <th className="py-3 px-4 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-bold text-slate-900">{b.product?.name || `Product #${b.product_id}`}</td>
                    <td className="py-3 px-4 text-slate-600">{b.batch_number || "—"} {b.expiry_date ? `• ${b.expiry_date}` : ""}</td>
                    <td className="py-3 px-4">{b.physical_qty}</td>
                    <td className="py-3 px-4 text-[#DC2626] font-bold">{b.damaged_qty}</td>
                    <td className="py-3 px-4 font-black text-emerald-700">{b.available_qty}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleAdjust(b.id, "STOCK_IN")}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
                      >
                        +5 Stock In
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-black text-slate-900">Recent Stock Movements</h2>
        </div>
        {movements.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No stock movements recorded yet.</div>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {movements.map((m) => (
              <div key={m.id} className="p-3.5 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900">{m.product?.name || `Product #${m.product_id}`}</span>
                  <span className="text-slate-500 ml-2">({m.movement_type}) • {m.notes}</span>
                </div>
                <span className="font-mono font-bold text-slate-700">Qty: {m.quantity} (After: {m.physical_after})</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
