"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ShoppingBag, Search, Filter, ArrowRight } from "lucide-react";
import apiClient from "../../../api/apiClient";

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/admin/orders");
      if (res.data?.success) {
        setOrders(res.data.data?.orders || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = orders.filter((o) => {
    const matchesStatus = statusFilter === "ALL" || o.orderStatus === statusFilter;
    const matchesSearch =
      (o.orderNumber && o.orderNumber.toLowerCase().includes(search.toLowerCase())) ||
      (o.shop?.name && o.shop.name.toLowerCase().includes(search.toLowerCase())) ||
      (o.user?.name && o.user.name.toLowerCase().includes(search.toLowerCase()));

    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919] tracking-tight">Platform Orders</h1>
          <p className="text-xs text-[#6B7280]">Audit all customer purchases and fulfillment status</p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Search Order # or Store..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] text-xs text-[#191919] outline-hidden focus:border-[#DA2627]/30"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] text-xs text-[#191919] outline-hidden"
          >
            <option value="ALL">All Statuses</option>
            <option value="PLACED">PLACED</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="PACKING">PACKING</option>
            <option value="READY_FOR_PICKUP">READY FOR PICKUP</option>
            <option value="ASSIGNED">ASSIGNED</option>
            <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 bg-[#F8F8F8] rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 p-8 space-y-2 text-[#6B7280]">
            <ShoppingBag className="w-12 h-12 text-slate-600 mx-auto" />
            <p className="text-sm font-bold">No orders found matching filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#191919]">
              <thead className="bg-[#F8F8F8] text-[#6B7280] uppercase tracking-wider font-bold">
                <tr>
                  <th className="py-3.5 px-4">Order ID</th>
                  <th className="py-3.5 px-4">Store</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Delivery Partner</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filtered.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F8F8F8] transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#191919]">
                      #{order.orderNumber || order.id}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#191919]">
                      {order.shop?.name || "Ruchi Mart"}
                    </td>
                    <td className="py-3 px-4 text-[#191919]">
                      <div className="font-medium text-[#191919]">
                        {order.recipientName || order.recipient_name || order.user?.name || "Customer"}
                      </div>
                      {(order.recipientName || order.recipient_name) ? (
                        <div className="text-[10px] text-[#DA2627] font-bold">
                          🎁 Recipient (by {order.user?.name || "User"})
                        </div>
                      ) : null}
                      {(order.recipientPhone || order.recipient_phone || order.user?.phone) && (
                        <div className="text-[10px] text-[#6B7280] font-mono">
                          📞 +91 {order.recipientPhone || order.recipient_phone || order.user?.phone}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#16A34A]">
                      {order.deliveryPartner?.user?.name || "Assigning..."}
                    </td>
                    <td className="py-3 px-4 font-black text-[#191919]">
                      ₹{order.totalAmount || order.total_amount || 0}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      {order.paymentMethod || order.payment_method} ({order.paymentStatus || order.payment_status})
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#DA2627]/10 text-[#DA2627] border border-[#DA2627]/30">
                        {String(order.orderStatus || order.order_status || "PLACED").replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/orders/${order.id}`}
                        target="_blank"
                        className="text-[#DA2627] hover:text-[#DA2627] font-bold"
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
      </div>
    </div>
  );
}
