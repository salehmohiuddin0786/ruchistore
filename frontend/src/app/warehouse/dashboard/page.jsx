"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  Layers,
  IndianRupee,
  ShoppingBag,
  Clock,
  AlertTriangle,
  TrendingUp,
  RefreshCw,
  ArrowRight,
  FileSpreadsheet,
  Truck,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { StatCard, ErrorBanner, EmptyState } from "../../../components/portal/PortalUI";
import { resolveImageUrl } from "../../../utils/imageUrl";

function MiniBarChart({ items, labelKey, valueKey, formatValue = (v) => v, color = "bg-[#DC2626]" }) {
  if (!items || items.length === 0) {
    return <p className="text-xs text-[#6B7280] py-8 text-center">No data available for selected range.</p>;
  }
  const max = Math.max(...items.map((i) => Number(i[valueKey] || 0)), 1);
  return (
    <div className="space-y-2.5">
      {items.map((item, idx) => {
        const val = Number(item[valueKey] || 0);
        const pct = Math.max(4, Math.round((val / max) * 100));
        return (
          <div key={idx} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-semibold text-[#191919] truncate">{item[labelKey]}</span>
              <span className="font-black text-[#191919] shrink-0">{formatValue(val, item)}</span>
            </div>
            <div className="h-2 rounded-full bg-[#F8F8F8] overflow-hidden border border-[#E5E7EB]">
              <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function WarehouseDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const load = async (from = fromDate, to = toDate) => {
    try {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await apiClient.get(`/warehouse/dashboard-analytics?${params.toString()}`);
      if (res.data?.success) setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load warehouse dashboard analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const k = data?.kpis || {};
  const charts = data?.charts || {};

  return (
    <div className="space-y-6">
      {/* Attractive Welcome & Filter Hero */}
      <div className="rounded-3xl bg-gradient-to-r from-[#191919] via-[#191919] to-[#DC2626] text-white p-5 sm:p-6 shadow-xl border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-black uppercase tracking-widest text-white/90">
            Single Central Warehouse • Live WMS
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-2 tracking-tight">Warehouse Command Center</h1>
          <p className="text-xs text-white/75 mt-1">
            Real-time inventory valuation, wholesale fulfilment, and stock health
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
            className="px-3 py-2 rounded-xl bg-white/90 text-[#191919] border border-white/20 text-xs font-semibold"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
            className="px-3 py-2 rounded-xl bg-white/90 text-[#191919] border border-white/20 text-xs font-semibold"
          />
          <button
            type="button"
            onClick={() => load(fromDate, toDate)}
            className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] border border-white/20 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-lg transition-all hover:-translate-y-0.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => load()} />

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link
          href="/warehouse/products"
          className="p-3.5 rounded-2xl ruchi-glass-card hover:border-[#DC2626]/40 flex items-center justify-between gap-2 transition-all duration-200 hover:-translate-y-0.5"
        >
          <span className="text-xs font-bold text-[#191919] flex items-center gap-2">
            <Package className="w-4 h-4 text-[#DC2626]" /> Manage Products
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-[#6B7280]" />
        </Link>
        <Link
          href="/warehouse/bulk-upload"
          className="p-3.5 rounded-2xl ruchi-glass-card hover:border-[#DC2626]/40 flex items-center justify-between gap-2 transition-all duration-200 hover:-translate-y-0.5"
        >
          <span className="text-xs font-bold text-[#191919] flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" /> Bulk Excel Upload
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-[#6B7280]" />
        </Link>
        <Link
          href="/warehouse/orders"
          className="p-3.5 rounded-2xl ruchi-glass-card hover:border-[#DC2626]/40 flex items-center justify-between gap-2 transition-all duration-200 hover:-translate-y-0.5"
        >
          <span className="text-xs font-bold text-[#191919] flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#2563EB]" /> Wholesale Orders
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-[#6B7280]" />
        </Link>
        <Link
          href="/warehouse/receiving"
          className="p-3.5 rounded-2xl ruchi-glass-card hover:border-[#DC2626]/40 flex items-center justify-between gap-2 transition-all duration-200 hover:-translate-y-0.5"
        >
          <span className="text-xs font-bold text-[#191919] flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#F59E0B]" /> Goods Receiving
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-[#6B7280]" />
        </Link>
      </div>

      {/* KPI Grid */}
      {loading && !data ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard title="Total Products" value={k.totalProducts ?? 0} subtitle={`${k.activeProducts ?? 0} active`} icon={Package} />
          <StatCard title="Inventory Qty" value={k.totalInventoryQty ?? 0} subtitle="Physical units" icon={Layers} tone="blue" />
          <StatCard
            title="Stock Valuation"
            value={`₹${Number(k.totalStockValuation || 0).toLocaleString("en-IN")}`}
            subtitle="At purchase cost"
            icon={IndianRupee}
            tone="emerald"
          />
          <StatCard
            title="Est. Gross Profit"
            value={`₹${Number(k.estimatedGrossProfit || 0).toLocaleString("en-IN")}`}
            subtitle="Wholesale margin"
            icon={TrendingUp}
            tone="emerald"
          />
          <StatCard title="Today's Orders" value={k.todaysOrders ?? 0} subtitle={`₹${Number(k.todaysWholesaleSales || 0).toLocaleString("en-IN")} sales`} icon={ShoppingBag} tone="red" />
          <StatCard title="Pending Orders" value={k.pendingOrders ?? 0} subtitle={`${k.processingOrders ?? 0} processing`} icon={Clock} tone="amber" />
          <StatCard title="Low Stock" value={k.lowStockCount ?? 0} subtitle="At or below min" icon={AlertTriangle} tone="amber" />
          <StatCard title="Out of Stock" value={k.outOfStockCount ?? 0} subtitle={`${k.damagedQty ?? 0} damaged`} icon={XCircle} tone="red" />
        </div>
      )}

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ruchi-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#191919]">Daily Order Trends</h2>
            <span className="text-[11px] font-bold text-[#6B7280]">Last 14 active days</span>
          </div>
          <MiniBarChart
            items={charts.dailyOrderTrends}
            labelKey="date"
            valueKey="sales"
            formatValue={(v, item) => `₹${v.toLocaleString("en-IN")} (${item.orders} POs)`}
            color="bg-[#DC2626]"
          />
        </div>

        <div className="ruchi-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#191919]">Monthly Wholesale Sales</h2>
            <span className="text-[11px] font-bold text-[#6B7280]">Last 6 months</span>
          </div>
          <MiniBarChart
            items={charts.monthlySales}
            labelKey="month"
            valueKey="sales"
            formatValue={(v, item) => `₹${v.toLocaleString("en-IN")} (${item.orders})`}
            color="bg-[#16A34A]"
          />
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ruchi-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#191919]">Category-Wise Stock Valuation</h2>
            <Link href="/warehouse/categories" className="text-xs font-bold text-[#DC2626] hover:underline">
              View Categories →
            </Link>
          </div>
          <MiniBarChart
            items={charts.categoryStock}
            labelKey="category"
            valueKey="valuation"
            formatValue={(v, item) => `₹${v.toLocaleString("en-IN")} (${item.stockQty} units)`}
            color="bg-[#2563EB]"
          />
        </div>

        <div className="ruchi-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#191919]">Best-Selling Wholesale Products</h2>
            <Link href="/warehouse/reports" className="text-xs font-bold text-[#DC2626] hover:underline">
              Full Report →
            </Link>
          </div>
          <MiniBarChart
            items={charts.bestSellingProducts}
            labelKey="name"
            valueKey="qtySold"
            formatValue={(v, item) => `${v} units (₹${Number(item.revenue || 0).toLocaleString("en-IN")})`}
            color="bg-[#191919]"
          />
        </div>
      </div>

      {/* Low Stock + Recent Movements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ruchi-glass-card rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-sm font-black text-[#191919]">Low-Stock & Out-of-Stock Alerts</h2>
            <Link href="/warehouse/inventory?filter=low" className="text-xs font-bold text-[#DC2626] hover:underline">
              Manage Stock →
            </Link>
          </div>
          {(charts.lowStockProducts || []).length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All Stock Healthy" description="No products are below minimum threshold." />
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {charts.lowStockProducts.map((p) => (
                <div key={p.productId} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={resolveImageUrl(p.image)}
                      alt={p.name}
                      className="w-10 h-10 rounded-xl object-cover bg-[#F8F8F8] border border-[#E5E7EB] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#191919] truncate">{p.name}</p>
                      <p className="text-[11px] text-[#6B7280] font-mono">{p.sku || `ID #${p.productId}`}</p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 ${
                      p.availableQty <= 0 ? "bg-[#DC2626]/10 text-[#DC2626]" : "bg-[#F59E0B]/15 text-[#B45309]"
                    }`}
                  >
                    {p.availableQty} / {p.threshold} min
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ruchi-glass-card rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-sm font-black text-[#191919]">Recent Stock Movements</h2>
            <Link href="/warehouse/movements" className="text-xs font-bold text-[#DC2626] hover:underline">
              Full Ledger →
            </Link>
          </div>
          {(data?.recentMovements || []).length === 0 ? (
            <EmptyState icon={Layers} title="No Movements Yet" description="Movements appear after receiving, picking, or adjustments." />
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {data.recentMovements.map((m) => (
                <div key={m.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-[#191919] truncate">{m.product?.name || `Product #${m.product_id}`}</p>
                    <p className="text-[11px] text-[#6B7280] truncate">{m.movement_type} • {m.reason || "System ledger"}</p>
                  </div>
                  <span className={`font-black shrink-0 ${m.quantity_delta >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                    {m.quantity_delta >= 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
