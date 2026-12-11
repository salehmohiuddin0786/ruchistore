"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Download } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { ErrorBanner, EmptyState } from "../../../components/portal/PortalUI";

const REPORT_TYPES = [
  { id: "inventory", label: "Inventory Report" },
  { id: "valuation", label: "Stock Valuation" },
  { id: "low_stock", label: "Low-Stock Report" },
  { id: "expiry", label: "Expiry Report" },
  { id: "orders", label: "Wholesale Orders" },
  { id: "gross_profit", label: "Gross Profit" },
  { id: "movements", label: "Stock Movements" },
  { id: "suppliers", label: "Suppliers & POs" },
  { id: "staff_activity", label: "Staff Activity" },
];

export default function WarehouseReportsPage() {
  const { showToast } = useToast();
  const [type, setType] = useState("inventory");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async (reportType = type) => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get(`/warehouse/reports?type=${reportType}`);
      if (res.data?.success) setRows(res.data.data?.rows || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load report");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(type);
  }, [type]);

  const exportExcel = async () => {
    try {
      const res = await apiClient.get(`/warehouse/reports?type=${type}&format=xlsx`, { responseType: "blob" });
      const href = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = href;
      a.download = `ruchi_warehouse_${type}_report.xlsx`;
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      showToast("Failed to export Excel report", "error");
    }
  };

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919]">Reports & Analytics</h1>
          <p className="text-xs text-[#6B7280]">Database-backed operational, valuation, expiry, and activity reports with Excel export</p>
        </div>
        <button
          type="button"
          onClick={exportExcel}
          className="px-4 py-2.5 rounded-xl bg-[#191919] text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4 text-[#16A34A]" /> Export Excel (.xlsx)
        </button>
      </div>

      <ErrorBanner message={error} onRetry={() => load(type)} />

      <div className="flex flex-wrap gap-2">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt.id}
            type="button"
            onClick={() => setType(rt.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              type === rt.id
                ? "bg-[#DC2626] text-white border-[#DC2626]"
                : "bg-[#FFFFFF] text-[#6B7280] border-[#E5E7EB] hover:text-[#191919]"
            }`}
          >
            {rt.label}
          </button>
        ))}
      </div>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Generating report...</div>
        ) : rows.length === 0 ? (
          <EmptyState icon={BarChart3} title="No Records" description="No rows matched this report." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  {columns.map((c) => (
                    <th key={c} className="p-3 whitespace-nowrap">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {rows.slice(0, 150).map((r, i) => (
                  <tr key={i}>
                    {columns.map((c) => (
                      <td key={c} className="p-3 whitespace-nowrap text-[#191919]">
                        {String(r[c] ?? "")}
                      </td>
                    ))}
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
