"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  IndianRupee,
  ShoppingBag,
  Store,
  Bike,
  Clock,
  RefreshCw,
  ArrowRight,
  Package,
  BarChart3,
  ShieldCheck,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import {
  PageHeader,
  StatCard,
  Card,
  StatusBadge,
  SkeletonCard,
  SkeletonTable,
  EmptyState,
  ErrorBanner,
  Button,
  MiniBarChart,
} from "../../../components/portal/PortalUI";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    totalShops: 0,
    totalDeliveryPartners: 0,
    activeOrdersCount: 0,
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");
      const [statsRes, ordersRes] = await Promise.allSettled([
        apiClient.get("/admin/stats"),
        apiClient.get("/admin/orders?limit=8"),
      ]);

      if (statsRes.status === "fulfilled" && statsRes.value.data?.success) {
        const d = statsRes.value.data.data || {};
        const s = d.stats || {};
        setStats({
          totalRevenue: Number(d.totalRevenue ?? s.todayRevenue ?? 0),
          totalOrders: Number(d.totalOrders ?? s.todayOrdersCount ?? 0),
          totalShops: Number(d.totalShops ?? s.totalShops ?? 0),
          totalDeliveryPartners: Number(d.totalDeliveryPartners ?? s.totalDeliveryPartners ?? 0),
          activeOrdersCount: Number(d.activeOrdersCount ?? s.todayOrdersCount ?? 0),
        });
      } else if (statsRes.status === "rejected") {
        setError(statsRes.reason?.response?.data?.message || "Failed to load platform statistics");
      }

      if (ordersRes.status === "fulfilled" && ordersRes.value.data?.success) {
        setRecentOrders(ordersRes.value.data.data?.orders || []);
      }
    } catch (err) {
      setError(err?.message || "Unable to load admin dashboard");
    } finally {
      setLoading(false);
    }
  };

  const orderChartData = recentOrders.slice(0, 6).map((o) => ({
    label: `#${String(o.orderNumber || o.id).slice(-4)}`,
    value: Number(o.totalAmount || o.total_amount || 0),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Enterprise Control Center"
        title="Platform Overview"
        subtitle="Real-time B2C & B2B metrics across Ruchi Store shops, central warehouse, and delivery fleet"
        actions={
          <>
            <Button variant="secondary" onClick={loadDashboard} loading={loading}>
              <RefreshCw className="w-4 h-4" /> Refresh
            </Button>
            <Link href="/admin/wholesale">
              <Button variant="primary">
                <BarChart3 className="w-4 h-4" /> Wholesale & P&amp;L
              </Button>
            </Link>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={loadDashboard} />

      {loading ? (
        <>
          <SkeletonCard count={4} />
          <SkeletonTable rows={5} />
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Platform GMV"
              value={`₹${Number(stats.totalRevenue || 0).toLocaleString("en-IN")}`}
              subtitle="Gross merchandise value"
              icon={IndianRupee}
              tone="emerald"
              href="/admin/payments"
            />
            <StatCard
              title="Total Orders"
              value={stats.totalOrders}
              subtitle={`${stats.activeOrdersCount} active orders`}
              icon={ShoppingBag}
              tone="red"
              href="/admin/orders"
            />
            <StatCard
              title="Partner Shops"
              value={stats.totalShops}
              subtitle="Registered retail stores"
              icon={Store}
              tone="blue"
              href="/admin/shops"
            />
            <StatCard
              title="Delivery Fleet"
              value={stats.totalDeliveryPartners}
              subtitle="Active delivery partners"
              icon={Bike}
              tone="amber"
              href="/admin/delivery-partners"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card
              title="Recent Order Values"
              subtitle="Latest customer order amounts (₹)"
              className="lg:col-span-1"
            >
              <MiniBarChart data={orderChartData} valuePrefix="₹" height={170} />
            </Card>

            <Card
              title="Quick Operations"
              subtitle="Jump directly to core enterprise workflows"
              className="lg:col-span-2"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { href: "/admin/shops", label: "Partner Shop Approvals", desc: "Manage storefronts & settlements", icon: Store },
                  { href: "/admin/products", label: "Master Catalogue", desc: "Pricing, SKUs & wholesale flags", icon: Package },
                  { href: "/admin/integration", label: "Portal Integration Health", desc: "Outbox events & stock sync", icon: BarChart3 },
                  { href: "/admin/audit-logs", label: "Security Audit Trail", desc: "Admin & financial action logs", icon: ShieldCheck },
                ].map((q) => {
                  const Icon = q.icon;
                  return (
                    <Link
                      key={q.href}
                      href={q.href}
                      className="p-4 rounded-2xl border border-[#E5E7EB] bg-[#F8F8F8]/60 hover:bg-white hover:border-[#DC2626]/40 transition-all flex items-center justify-between gap-3 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[#DC2626] shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-[#191919] truncate">{q.label}</p>
                          <p className="text-[11px] text-[#6B7280] truncate">{q.desc}</p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#6B7280] group-hover:text-[#DC2626] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </Card>
          </div>

          <Card
            title="Live Platform Order Stream"
            subtitle="Latest customer orders across all partner stores"
            bodyClassName="p-0"
            action={
              <Link href="/admin/orders" className="text-xs font-bold text-[#DC2626] hover:underline flex items-center gap-1">
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          >
            {recentOrders.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No orders placed yet"
                description="Customer orders will appear here in real time once placed."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[600px]">
                  <thead className="bg-[#F8F8F8] text-[#6B7280] uppercase tracking-wider font-bold border-b border-[#E5E7EB]">
                    <tr>
                      <th className="py-3.5 px-5">Order ID</th>
                      <th className="py-3.5 px-5">Store</th>
                      <th className="py-3.5 px-5">Customer</th>
                      <th className="py-3.5 px-5">Amount</th>
                      <th className="py-3.5 px-5">Status</th>
                      <th className="py-3.5 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] text-[#191919]">
                    {recentOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-[#F8F8F8] transition-colors">
                        <td className="py-3.5 px-5 font-mono font-bold text-[#191919]">
                          #{order.orderNumber || order.id}
                        </td>
                        <td className="py-3.5 px-5 font-semibold">
                          {order.shop?.name || "Ruchi Mart"}
                        </td>
                        <td className="py-3.5 px-5 text-[#6B7280]">
                          {order.user?.name || "Customer"}
                        </td>
                        <td className="py-3.5 px-5 font-black">
                          ₹{Number(order.totalAmount || order.total_amount || 0).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3.5 px-5">
                          <StatusBadge status={order.orderStatus || order.order_status || "PLACED"} />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <Link
                            href={`/orders/${order.id}`}
                            target="_blank"
                            className="text-[#DC2626] hover:underline font-bold"
                          >
                            Inspect
                          </Link>
                        </td>
                      </tr>
                    ))}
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
