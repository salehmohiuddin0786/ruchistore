"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeftRight, Search } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { ErrorBanner, EmptyState } from "../../../components/portal/PortalUI";

export default function WarehouseMovementsPage() {
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [movementType, setMovementType] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async (p = page) => {
    try {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ page: String(p), limit: "25" });
      if (search) params.set("search", search);
      if (movementType) params.set("movementType", movementType);
      const res = await apiClient.get(`/warehouse/movements?${params.toString()}`);
      if (res.data?.success) {
        setMovements(res.data.data?.movements || []);
        setPagination(res.data.data?.pagination || { page: 1, totalPages: 1 });
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load stock movements");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
  }, [page, movementType]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Stock Movement Ledger</h1>
        <p className="text-xs text-[#6B7280]">Immutable audit trail of all stock in, out, reservations, and approved adjustments</p>
      </div>

      <ErrorBanner message={error} onRetry={() => load(page)} />

      <div className="ruchi-glass-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            load(1);
          }}
          className="flex-1 flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product, SKU, reason..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs"
            />
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#191919] text-white text-xs font-bold cursor-pointer">
            Search
          </button>
        </form>

        <select
          value={movementType}
          onChange={(e) => {
            setMovementType(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs font-semibold"
        >
          <option value="">All Movement Types</option>
          <option value="OPENING_STOCK">Opening Stock</option>
          <option value="GOODS_RECEIPT">Goods Receipt</option>
          <option value="WHOLESALE_DISPATCH">Wholesale Dispatch</option>
          <option value="ADJUSTMENT_APPROVED">Approved Adjustment</option>
          <option value="RETURN_RESTOCK">Return Restock</option>
          <option value="DAMAGE_WRITE_OFF">Damage Write-off</option>
        </select>
      </div>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading movements...</div>
        ) : movements.length === 0 ? (
          <EmptyState icon={ArrowLeftRight} title="No Movements Found" description="No stock ledger records match the filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Product / SKU</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Delta</th>
                  <th className="p-3">Before → After</th>
                  <th className="p-3">Staff</th>
                  <th className="p-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="p-3 text-[#6B7280] whitespace-nowrap">{new Date(m.created_at).toLocaleString()}</td>
                    <td className="p-3 font-bold text-[#191919] whitespace-nowrap">
                      {m.product?.name || `#${m.product_id}`}
                      {m.product?.sku && <span className="block text-[10px] font-mono text-[#6B7280]">{m.product.sku}</span>}
                    </td>
                    <td className="p-3 font-semibold whitespace-nowrap">{m.movement_type}</td>
                    <td className={`p-3 font-black whitespace-nowrap ${m.quantity_delta >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                      {m.quantity_delta >= 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                    </td>
                    <td className="p-3 whitespace-nowrap">{m.before_qty} → {m.after_qty}</td>
                    <td className="p-3 text-[#6B7280] whitespace-nowrap">{m.performedBy?.name || "-"}</td>
                    <td className="p-3 text-[#6B7280]">{m.reason || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] font-bold disabled:opacity-40 cursor-pointer"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] font-bold disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
