"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  IndianRupee,
  Clock,
  ArrowRight,
  AlertTriangle,
  Package,
  Layers,
  Warehouse,
  RefreshCw,
  Truck,
  CheckCircle2,
  Plus,
  Search,
  Wallet,
  Sparkles,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import { resolveImageUrl, FALLBACK_PRODUCT_IMAGE } from "../../../utils/imageUrl";
import {
  Card,
  StatusBadge,
  SkeletonCard,
  SkeletonTable,
  EmptyState,
  ErrorBanner,
  Button,
} from "../../../components/portal/PortalUI";
import {
  PremiumMetricCard,
  AreaSparklineChart,
  InventoryHealthMeter,
  TransferMiniTimeline,
} from "../../../components/shop-owner/ShopOwnerUI";

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 17) return "Good afternoon";
  return "Good evening";
}

export default function ShopOwnerDashboardPage() {
  const { user } = useAuth();
  const [rangeDays, setRangeDays] = useState(14);
  const [orderSearch, setOrderSearch] = useState("");
  const [shopInfo, setShopInfo] = useState(null);
  const [stats, setStats] = useState({
    todayRevenue: 0,
    todayOrders: 0,
    totalOrders: 0,
    pendingToPack: 0,
    completedOrders: 0,
    totalProducts: 0,
    availableStockUnits: 0,
    healthyCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    incomingTransfers: 0,
    incomingUnits: 0,
    netEarnings: 0,
    netPayable: 0,
  });
  const [dailySales, setDailySales] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [incomingList, setIncomingList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async (days = rangeDays) => {
    try {
      setLoading(true);
      setError("");
      const toDate = new Date();
      const fromDate = new Date();
      fromDate.setDate(toDate.getDate() - days);
      const fromStr = fromDate.toISOString().slice(0, 10);
      const toStr = toDate.toISOString().slice(0, 10);

      const [statsRes, ordersRes, invRes, trRes, earnRes, analyticsRes, shopRes] =
        await Promise.allSettled([
          apiClient.get("/shop-owner/stats"),
          apiClient.get("/shop-owner/orders?limit=10"),
          apiClient.get("/shop-owner/inventory"),
          apiClient.get("/stock-transfers"),
          apiClient.get("/shop-owner/earnings"),
          apiClient.get(`/shop-owner/analytics?from=${fromStr}&to=${toStr}`),
          apiClient.get("/shop-owner/shop"),
        ]);

      if (shopRes.status === "fulfilled" && shopRes.value?.data?.success) {
        setShopInfo(shopRes.value.data.data?.shop || shopRes.value.data.data || null);
      }

      const nextStats = {
        todayRevenue: 0,
        todayOrders: 0,
        totalOrders: 0,
        pendingToPack: 0,
        completedOrders: 0,
        totalProducts: 0,
        availableStockUnits: 0,
        healthyCount: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
        incomingTransfers: 0,
        incomingUnits: 0,
        netEarnings: 0,
        netPayable: 0,
      };

      if (statsRes.status === "fulfilled" && statsRes.value?.data?.success) {
        const sd = statsRes.value.data.data?.stats || statsRes.value.data.data || {};
        nextStats.todayRevenue = Number(sd.todayRevenue ?? sd.todaySales ?? 0);
        nextStats.todayOrders = Number(sd.todayOrders ?? sd.todayOrdersCount ?? 0);
        nextStats.pendingToPack = Number(sd.pendingToPack ?? sd.pendingOrdersCount ?? 0);
        nextStats.lowStockCount = Number(sd.lowStockCount ?? 0);
      } else if (statsRes.status === "rejected") {
        setError(statsRes.reason?.response?.data?.message || "Unable to load store statistics");
      }

      if (ordersRes.status === "fulfilled" && ordersRes.value?.data?.success) {
        const rawOrders = ordersRes.value.data.data?.orders || ordersRes.value.data.data || [];
        const list = Array.isArray(rawOrders) ? rawOrders : [];
        const sorted = [...list].sort(
          (a, b) => new Date(b.createdAt || b.created_at) - new Date(a.createdAt || a.created_at)
        );
        setRecentOrders(sorted);
        nextStats.totalOrders = sorted.length;
        nextStats.completedOrders = sorted.filter(
          (o) => String(o.orderStatus || o.order_status).toUpperCase() === "DELIVERED"
        ).length;
      }

      if (invRes.status === "fulfilled" && invRes.value?.data?.success) {
        const inv = invRes.value.data.data?.inventory || [];
        nextStats.totalProducts = inv.length;
        nextStats.availableStockUnits = inv.reduce(
          (sum, item) => sum + Number(item.available ?? item.stock ?? 0),
          0
        );
        const outItems = inv.filter((item) => Number(item.stock ?? 0) <= 0);
        const lowItems = inv.filter(
          (item) => Number(item.stock ?? 0) > 0 && Number(item.stock ?? 0) <= Number(item.threshold ?? 10)
        );
        nextStats.outOfStockCount = outItems.length;
        nextStats.lowStockCount = lowItems.length + outItems.length;
        nextStats.healthyCount = Math.max(0, inv.length - outItems.length - lowItems.length);
        setLowStockItems([...outItems, ...lowItems].slice(0, 5));
      }

      if (trRes.status === "fulfilled" && trRes.value?.data?.success) {
        const transfers = trRes.value.data.data?.transfers || [];
        const activeTr = transfers.filter((t) =>
          ["PENDING", "APPROVED", "DISPATCHED", "IN_TRANSIT", "ARRIVED"].includes(t.status)
        );
        nextStats.incomingTransfers = activeTr.length;
        nextStats.incomingUnits = activeTr.reduce(
          (sum, t) =>
            sum +
            (t.items || []).reduce(
              (s, i) => s + Number(i.dispatched_qty || i.approved_qty || i.requested_qty || 0),
              0
            ),
          0
        );
        setIncomingList(transfers.slice(0, 4));
      }

      if (earnRes.status === "fulfilled" && earnRes.value?.data?.success) {
        const ed = earnRes.value.data.data || {};
        nextStats.netEarnings = Number(ed.netEarnings || 0);
        nextStats.netPayable = Number(ed.netPayable || 0);
        if (ed.deliveredOrdersCount !== undefined) {
          nextStats.completedOrders = Number(ed.deliveredOrdersCount || 0);
        }
      }

      if (analyticsRes.status === "fulfilled" && analyticsRes.value?.data?.success) {
        const ad = analyticsRes.value.data.data || {};
        if (ad.summary?.totalOrders !== undefined) {
          nextStats.totalOrders = Number(ad.summary.totalOrders || 0);
        }
        const ds = (ad.dailySales || []).map((d) => ({
          label: d.date || d.day || "",
          value: Number(d.sales ?? d.revenue ?? 0),
          meta: d.orders !== undefined ? `${d.orders} orders` : undefined,
        }));
        setDailySales(ds);
        setTopProducts((ad.topProducts || ad.bestSellers || []).slice(0, 5));
      }

      setStats(nextStats);
    } catch (err) {
      setError(err?.message || "Dashboard loading error");
    } finally {
      setLoading(false);
    }
  }, [rangeDays]);

  useEffect(() => {
    loadDashboard(rangeDays);
  }, [rangeDays, loadDashboard]);

  const filteredOrders = recentOrders.filter((o) => {
    if (!orderSearch.trim()) return true;
    const q = orderSearch.toLowerCase();
    const hay = `${o.orderNumber || o.order_number || o.id} ${o.user?.name || ""} ${o.orderStatus || ""}`.toLowerCase();
    return hay.includes(q);
  });

  const sparkValues = dailySales.slice(-7).map((d) => d.value);
  const todayLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const shopIsOpen = shopInfo?.is_open ?? shopInfo?.isOpen ?? true;

  return (
    <div className="space-y-6">
      {/* Premium Branded Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#191919] via-[#5C1212] to-[#DC2626] text-white p-6 sm:p-8 shadow-[0_18px_40px_-18px_rgba(220,38,38,0.45)] border border-white/10">
        <div className="hidden sm:block absolute -top-16 -right-12 w-72 h-72 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] font-black uppercase tracking-wider">
                <Sparkles className="w-3 h-3 text-[#F59E0B]" />
                {shopInfo?.name || "Ruchi Store Merchant"}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 text-[11px] font-semibold text-white/85">
                {todayLabel}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                  shopIsOpen ? "bg-[#16A34A] text-white" : "bg-white/20 text-white"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${shopIsOpen ? "bg-white animate-pulse" : "bg-red-300"}`} />
                {shopIsOpen ? "Store Open" : "Store Closed"}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {getGreeting()}, {user?.name || "Store Partner"}
            </h1>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              Track live retail orders, Shop-Owned &amp; Ruchi-Supplied inventory, incoming warehouse stock transfers, and store settlements in one place.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="secondary"
              onClick={() => loadDashboard(rangeDays)}
              loading={loading}
              className="!bg-white/15 !text-white !border-white/25 hover:!bg-white/25"
            >
              <RefreshCw className="w-4 h-4" /> Refresh
            </Button>
            <Link href="/shop-owner/products">
              <Button variant="secondary" className="!bg-white/15 !text-white !border-white/25 hover:!bg-white/25">
                <Plus className="w-4 h-4" /> Add Product
              </Button>
            </Link>
            <Link href="/shop-owner/warehouse">
              <Button variant="secondary" className="!bg-white !text-[#191919] hover:!bg-[#F8F8F8]">
                <Warehouse className="w-4 h-4 text-[#DC2626]" /> Request Stock
              </Button>
            </Link>
            <Link href="/shop-owner/orders">
              <Button variant="dark" className="!bg-[#191919] !border-white/15 hover:!bg-black">
                <ShoppingBag className="w-4 h-4" /> Orders
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <ErrorBanner message={error} onRetry={() => loadDashboard(rangeDays)} />

      {loading ? (
        <>
          <SkeletonCard count={4} />
          <SkeletonTable rows={5} />
        </>
      ) : (
        <>
          {/* 8 Premium Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <PremiumMetricCard
              title="Today's Sales"
              value={`₹${stats.todayRevenue.toLocaleString("en-IN")}`}
              subtitle="Live retail order revenue"
              icon={IndianRupee}
              tone="emerald"
              sparkline={sparkValues}
              href="/shop-owner/earnings"
            />
            <PremiumMetricCard
              title="Total Orders"
              value={stats.totalOrders.toLocaleString("en-IN")}
              subtitle={`${stats.todayOrders} placed today`}
              icon={ShoppingBag}
              tone="red"
              href="/shop-owner/orders"
            />
            <PremiumMetricCard
              title="Pending Orders"
              value={stats.pendingToPack}
              subtitle="Awaiting acceptance or packing"
              icon={Clock}
              tone="amber"
              href="/shop-owner/orders"
            />
            <PremiumMetricCard
              title="Completed Orders"
              value={stats.completedOrders.toLocaleString("en-IN")}
              subtitle="Delivered to customers"
              icon={CheckCircle2}
              tone="emerald"
              href="/shop-owner/orders"
            />
            <PremiumMetricCard
              title="Available Inventory"
              value={stats.availableStockUnits.toLocaleString("en-IN")}
              subtitle={`Across ${stats.totalProducts} store SKUs`}
              icon={Layers}
              tone="blue"
              href="/shop-owner/inventory"
            />
            <PremiumMetricCard
              title="Low-Stock Products"
              value={stats.lowStockCount}
              subtitle={`${stats.outOfStockCount} out of stock`}
              icon={AlertTriangle}
              tone={stats.lowStockCount > 0 ? "red" : "emerald"}
              href="/shop-owner/inventory"
            />
            <PremiumMetricCard
              title="Incoming Warehouse"
              value={stats.incomingUnits.toLocaleString("en-IN")}
              subtitle={`${stats.incomingTransfers} active transfers`}
              icon={Truck}
              tone="blue"
              href="/shop-owner/transfers"
            />
            <PremiumMetricCard
              title="Net Earnings"
              value={`₹${stats.netEarnings.toLocaleString("en-IN")}`}
              subtitle={`Pending settlement: ₹${stats.netPayable.toLocaleString("en-IN")}`}
              icon={Wallet}
              tone="charcoal"
              href="/shop-owner/earnings"
            />
          </div>

          {/* Analytics Chart + Inventory Health */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card
              title="Sales & Revenue Trend"
              subtitle="Daily retail sales performance from live orders"
              className="lg:col-span-7"
              action={
                <div className="flex items-center gap-1 bg-[#F8F8F8] p-1 rounded-xl border border-[#E5E7EB]">
                  {[7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setRangeDays(d)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        rangeDays === d
                          ? "bg-[#DC2626] text-white"
                          : "text-[#6B7280] hover:text-[#191919]"
                      }`}
                    >
                      {d}D
                    </button>
                  ))}
                </div>
              }
            >
              <AreaSparklineChart
                data={dailySales}
                height={210}
                color="#DC2626"
                valuePrefix="₹"
                emptyText="No sales recorded in this date range yet"
              />
            </Card>

            <Card
              title="Inventory Health & Alerts"
              subtitle="Real-time sellable vs incoming warehouse units"
              className="lg:col-span-5"
              action={
                <Link href="/shop-owner/inventory" className="text-xs font-bold text-[#DC2626] hover:underline">
                  Manage →
                </Link>
              }
            >
              <div className="space-y-5">
                <InventoryHealthMeter
                  total={stats.totalProducts}
                  healthy={stats.healthyCount}
                  low={Math.max(0, stats.lowStockCount - stats.outOfStockCount)}
                  outOfStock={stats.outOfStockCount}
                  incomingUnits={stats.incomingUnits}
                />

                {lowStockItems.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#16A34A]/5 border border-[#16A34A]/20 flex items-center gap-2.5 text-xs font-bold text-[#16A34A]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    All store SKUs are above reorder thresholds.
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#6B7280]">
                      Priority Restock Alerts
                    </p>
                    {lowStockItems.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={resolveImageUrl(item.image) || FALLBACK_PRODUCT_IMAGE}
                            alt={item.name}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                            }}
                            className="w-8 h-8 rounded-lg object-cover bg-white border border-[#E5E7EB] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#191919] truncate">{item.name}</p>
                            <p className="text-[10px] text-[#6B7280] font-mono truncate">
                              Min: {item.threshold || 10}
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-[#DC2626]/10 text-[#DC2626] text-[11px] font-black shrink-0">
                          {item.stock ?? 0} left
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Warehouse Integration & Top Products */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card
              title="Warehouse Stock Transfers"
              subtitle="Live central warehouse requests & delivery sync"
              className="lg:col-span-7"
              action={
                <Link href="/shop-owner/warehouse">
                  <Button variant="primary" size="sm">
                    <Plus className="w-3.5 h-3.5" /> Request Stock
                  </Button>
                </Link>
              }
            >
              {incomingList.length === 0 ? (
                <EmptyState
                  icon={Truck}
                  title="No warehouse transfers yet"
                  description="Browse the Ruchi Central Warehouse catalogue to restock your store."
                  action={
                    <Link href="/shop-owner/warehouse">
                      <Button variant="primary" size="sm">Browse Warehouse Catalogue</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {incomingList.map((tr) => {
                    const st = tr.delivery_status && tr.delivery_status !== "UNASSIGNED"
                      ? tr.delivery_status
                      : tr.status;
                    const totalQty = (tr.items || []).reduce(
                      (s, i) => s + Number(i.delivered_qty || i.dispatched_qty || i.requested_qty || 0),
                      0
                    );
                    return (
                      <div
                        key={tr.id}
                        className="p-3.5 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-mono font-black text-[#191919]">
                              {tr.transfer_number}
                            </span>
                            <span className="text-[11px] text-[#6B7280] font-medium">
                              • {tr.items?.length || 0} SKUs ({totalQty} units)
                            </span>
                          </div>
                          <StatusBadge status={st} />
                        </div>
                        <TransferMiniTimeline status={st} />
                      </div>
                    );
                  })}
                  <div className="pt-1 text-right">
                    <Link href="/shop-owner/transfers" className="text-xs font-bold text-[#DC2626] hover:underline">
                      View All Transfers →
                    </Link>
                  </div>
                </div>
              )}
            </Card>

            <Card
              title="Top-Selling Products"
              subtitle="Best performers in your selected period"
              className="lg:col-span-5"
              action={
                <Link href="/shop-owner/analytics" className="text-xs font-bold text-[#DC2626] hover:underline">
                  Full Report →
                </Link>
              }
            >
              {topProducts.length === 0 ? (
                <EmptyState
                  icon={Package}
                  title="No product sales data yet"
                  description="Top-selling items will appear here as orders are completed."
                />
              ) : (
                <div className="space-y-3">
                  {topProducts.map((p, idx) => {
                    const maxRev = Math.max(...topProducts.map((x) => Number(x.revenue || x.unitsSold || 1)), 1);
                    const val = Number(p.revenue || p.unitsSold || 0);
                    const pct = Math.max(8, Math.round((val / maxRev) * 100));
                    return (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#191919] truncate">
                            {idx + 1}. {p.name || p.productName}
                          </span>
                          <span className="font-black text-[#191919] tabular-nums shrink-0">
                            {p.revenue !== undefined
                              ? `₹${Number(p.revenue).toLocaleString("en-IN")}`
                              : `${p.unitsSold || 0} sold`}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#F8F8F8] border border-[#E5E7EB] overflow-hidden">
                          <div className="h-full bg-[#DC2626] rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Recent Orders */}
          <Card
            title="Recent Customer Orders"
            subtitle="Search and manage incoming retail orders"
            bodyClassName="p-0"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-44 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Filter orders..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs"
                  />
                </div>
                <Link href="/shop-owner/orders" className="text-xs font-bold text-[#DC2626] hover:underline flex items-center gap-1">
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            }
          >
            {filteredOrders.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No matching orders"
                description="Incoming customer orders will appear here automatically."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-[#F8F8F8] text-[#6B7280] uppercase tracking-wider font-bold border-b border-[#E5E7EB]">
                    <tr>
                      <th className="py-3.5 px-5">Order #</th>
                      <th className="py-3.5 px-5">Customer</th>
                      <th className="py-3.5 px-5">Items</th>
                      <th className="py-3.5 px-5">Amount</th>
                      <th className="py-3.5 px-5">Payment</th>
                      <th className="py-3.5 px-5">Status</th>
                      <th className="py-3.5 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] text-[#191919]">
                    {filteredOrders.map((order) => {
                      const custName = order.user?.name || order.customer?.name || "Customer";
                      const initials = custName.slice(0, 1).toUpperCase();
                      return (
                        <tr key={order.id} className="hover:bg-[#F8F8F8] transition-colors">
                          <td className="py-3.5 px-5 font-mono font-bold">
                            #{order.orderNumber || order.order_number || order.id}
                          </td>
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-[#DC2626]/10 text-[#DC2626] text-[10px] font-black flex items-center justify-center shrink-0">
                                {initials}
                              </div>
                              <span className="font-semibold truncate max-w-[140px]">{custName}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-5 text-[#6B7280]">
                            {order.items?.length || order.itemCount || 1} item(s)
                          </td>
                          <td className="py-3.5 px-5 font-black tabular-nums">
                            ₹{Number(order.totalAmount ?? order.total_amount ?? 0).toLocaleString("en-IN")}
                          </td>
                          <td className="py-3.5 px-5">
                            <StatusBadge status={order.paymentStatus || order.payment_status || "PAID"} />
                          </td>
                          <td className="py-3.5 px-5">
                            <StatusBadge status={order.orderStatus || order.order_status || order.status} />
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <Link href="/shop-owner/orders" className="text-[#DC2626] font-bold hover:underline">
                              Manage
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
