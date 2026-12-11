"use client";

import React, { useEffect, useState } from "react";
import { Users, Star, Search, ShoppingBag, IndianRupee, RefreshCw } from "lucide-react";
import apiClient from "../../../api/apiClient";
import {
  PageHeader,
  StatCard,
  Card,
  EmptyState,
  ErrorBanner,
  SkeletonTable,
  Button,
} from "../../../components/portal/PortalUI";

export default function ShopOwnerCustomersPage() {
  const [data, setData] = useState({ customers: [], reviews: [], productReviews: [] });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/shop-owner/customers");
      if (res.data?.success) setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load shop customers & reviews");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const customers = data.customers || [];
  const allReviews = [...(data.reviews || []), ...(data.productReviews || [])];
  const filtered = customers.filter(
    (c) =>
      !search ||
      c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.phoneMasked?.includes(search)
  );

  const totalSpent = customers.reduce((s, c) => s + Number(c.totalSpent || 0), 0);
  const repeatCount = customers.filter((c) => Number(c.orderCount || 0) > 1).length;
  const avgRating =
    allReviews.length > 0
      ? (allReviews.reduce((s, r) => s + Number(r.rating || 0), 0) / allReviews.length).toFixed(1)
      : "—";

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Customer Insights"
        title="Customers & Feedback"
        subtitle="Shop-scoped customer order history (masked PII) and verified store reviews"
        actions={
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer..."
                className="w-full pl-9 pr-3 py-2 rounded-xl text-xs"
              />
            </div>
            <Button variant="secondary" onClick={load} loading={loading}>
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Customers" value={customers.length} subtitle="Unique buyers" icon={Users} tone="blue" />
        <StatCard title="Repeat Buyers" value={repeatCount} subtitle="2+ orders placed" icon={ShoppingBag} tone="emerald" />
        <StatCard
          title="Customer Spend"
          value={`₹${totalSpent.toLocaleString("en-IN")}`}
          subtitle="Lifetime shop revenue"
          icon={IndianRupee}
          tone="red"
        />
        <StatCard title="Average Rating" value={avgRating} subtitle={`${allReviews.length} total reviews`} icon={Star} tone="amber" />
      </div>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : (
        <Card title={`Customer Order Summary (${filtered.length})`} bodyClassName="p-0">
          {filtered.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No Customers Yet"
              description="Customers who place orders at your shop appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[540px]">
                <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                  <tr>
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Contact</th>
                    <th className="py-3.5 px-4">Orders</th>
                    <th className="py-3.5 px-4">Total Spent</th>
                    <th className="py-3.5 px-4">Last Order</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filtered.map((c) => (
                    <tr key={c.customerId} className="hover:bg-[#F8F8F8] transition-colors">
                      <td className="py-3.5 px-4 font-bold text-[#191919]">{c.name}</td>
                      <td className="py-3.5 px-4 font-mono text-[#6B7280]">{c.phoneMasked}</td>
                      <td className="py-3.5 px-4 font-bold">{c.orderCount}</td>
                      <td className="py-3.5 px-4 font-black text-[#16A34A]">
                        ₹{Number(c.totalSpent).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3.5 px-4 text-[#6B7280]">
                        {new Date(c.lastOrderAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <Card title="Recent Store & Product Reviews" bodyClassName="p-0">
        {allReviews.length === 0 ? (
          <EmptyState
            icon={Star}
            title="No Reviews Yet"
            description="Customer ratings and feedback will appear here."
          />
        ) : (
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {allReviews.slice(0, 20).map((r, i) => (
              <div key={i} className="p-4 flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-[#191919]">
                    {r.user?.name || "Customer"} {r.product?.name ? `• ${r.product.name}` : ""}
                  </p>
                  <p className="text-[#6B7280] mt-0.5">{r.comment || "Rated store experience"}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#F59E0B]/15 text-[#B45309] font-black shrink-0">
                  ★ {r.rating}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
