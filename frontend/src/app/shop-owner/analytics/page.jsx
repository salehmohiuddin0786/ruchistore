"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Download, Printer, ShoppingBag, IndianRupee, Star, AlertTriangle } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import {
  PageHeader,
  Card,
  ErrorBanner,
  SkeletonCard,
  SkeletonTable,
  Button,
  EmptyState,
} from "../../../components/portal/PortalUI";
import {
  PremiumMetricCard,
  AreaSparklineChart,
} from "../../../components/shop-owner/ShopOwnerUI";

export default function ShopOwnerAnalyticsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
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
      const res = await apiClient.get(`/shop-owner/analytics?${params.toString()}`);
      if (res.data?.success) setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load shop analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const exportExcel = async () => {
    try {
      const params = new URLSearchParams({ format: "xlsx" });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await apiClient.get(`/shop-owner/analytics?${params.toString()}`, { responseType: "blob" });
      const href = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = href;
      a.download = "shop_analytics_report.xlsx";
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      showToast("Export failed", "error");
    }
  };

  const s = data?.summary || {};
  const chartData = (data?.dailySales || []).map((d) => ({
    label: d.date,
    value: Number(d.sales || 0),
    meta: `${d.orders || 0} orders`,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Reports & Performance"
        title="Shop Analytics & Reports"
        subtitle="Daily sales trends, best-selling products, cancellations, and customer ratings"
        actions={
          <>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print
            </Button>
            <Button variant="dark" onClick={exportExcel}>
              <Download className="w-4 h-4 text-[#16A34A]" /> Export Excel
            </Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#6B7280] mb-1">From Date</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-3 py-2 rounded-xl" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#6B7280] mb-1">To Date</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-3 py-2 rounded-xl" />
          </div>
          <div className="pt-4">
            <Button variant="primary" onClick={load} loading={loading}>
              Apply Range
            </Button>
          </div>
        </div>
      </Card>

      <ErrorBanner message={error} onRetry={load} />

      {loading || !data ? (
        <>
          <SkeletonCard count={4} />
          <SkeletonTable rows={5} />
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <PremiumMetricCard
              title="Total Revenue"
              value={`₹${Number(s.totalRevenue || 0).toLocaleString("en-IN")}`}
              subtitle={`${s.completedOrders ?? 0} completed orders`}
              icon={IndianRupee}
              tone="emerald"
              sparkline={chartData.slice(-7).map((d) => d.value)}
            />
            <PremiumMetricCard
              title="Total Orders"
              value={s.totalOrders ?? 0}
              subtitle={`${s.pendingOrders ?? 0} pending • ${s.cancelledOrders ?? 0} cancelled`}
              icon={ShoppingBag}
              tone="red"
            />
            <PremiumMetricCard
              title="Store Rating"
              value={`${s.avgRating ?? 4.8} ★`}
              subtitle={`${s.totalReviews ?? 0} verified reviews`}
              icon={Star}
              tone="amber"
            />
            <PremiumMetricCard
              title="Low Stock SKUs"
              value={s.lowStockCount ?? 0}
              subtitle={`${s.pendingSettlementsCount ?? 0} pending payouts`}
              icon={AlertTriangle}
              tone="amber"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card title="Daily Sales Trend" subtitle="Revenue across selected date range">
              <AreaSparklineChart
                data={chartData}
                height={210}
                color="#DC2626"
                valuePrefix="₹"
                emptyText="No sales recorded in selected date range."
              />
            </Card>

            <Card title="Best-Selling Products" subtitle="Top products by units sold and revenue">
              {(data.bestSellers || []).length === 0 ? (
                <EmptyState
                  icon={BarChart3}
                  title="No product sales recorded yet"
                  description="Product performance metrics will populate as orders are fulfilled."
                />
              ) : (
                <div className="divide-y divide-[#E5E7EB] text-xs">
                  {data.bestSellers.map((p, idx) => (
                    <div key={p.productId || idx} className="py-3 flex items-center justify-between gap-2">
                      <span className="font-bold text-[#191919] truncate">
                        {idx + 1}. {p.name}
                      </span>
                      <span className="font-black text-[#16A34A] shrink-0 tabular-nums">
                        {p.qtySold} sold (₹{Number(p.revenue || 0).toLocaleString("en-IN")})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
