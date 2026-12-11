"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  RefreshCw,
  Eye,
  X,
  CheckCircle2,
  Package,
  Truck,
  Store,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";
import { resolveImageUrl, FALLBACK_PRODUCT_IMAGE } from "../../../utils/imageUrl";

const STATUS_TABS = [
  { id: "ALL", label: "All Orders" },
  { id: "SUBMITTED", label: "New Orders" },
  { id: "PENDING_CONFIRMATION", label: "Pending Confirmation" },
  { id: "CONFIRMED", label: "Confirmed" },
  { id: "PICKING", label: "Picking" },
  { id: "PACKED", label: "Packing / Partial" },
  { id: "READY_FOR_PICKUP", label: "Ready for Pickup" },
  { id: "READY_FOR_DISPATCH", label: "Ready for Dispatch" },
  { id: "DISPATCHED", label: "Dispatched" },
  { id: "COMPLETED", label: "Completed" },
  { id: "CANCELLED", label: "Cancelled" },
];

function WarehouseOrdersContent() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "ALL";
  const { user } = useAuth();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [orders, setOrders] = useState([]);
  const [counts, setCounts] = useState({});
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pickupCodeInput, setPickupCodeInput] = useState("");

  const canConfirm = ["WAREHOUSE_MANAGER", "ADMIN"].includes(user?.role);

  useEffect(() => {
    const paramStatus = searchParams.get("status");
    if (paramStatus) setStatusFilter(paramStatus);
  }, [searchParams]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const params = new URLSearchParams({ status: statusFilter, page: String(page), limit: "15" });
      if (search.trim()) params.set("search", search.trim());
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      const res = await apiClient.get(`/warehouse/orders?${params.toString()}`);
      if (res.data?.success) {
        setOrders(res.data.data?.orders || []);
        setCounts(res.data.data?.counts || {});
        setPagination(res.data.data?.pagination || { total: 0, page: 1, pages: 1 });
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to load wholesale orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [statusFilter, page]);

  const openOrderDetails = async (poId) => {
    try {
      const res = await apiClient.get(`/warehouse/orders/${poId}`);
      if (res.data?.success) {
        setSelectedOrder(res.data.data?.order);
        setPickupCodeInput("");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load order details", "error");
    }
  };

  const handleStatusUpdate = async (poId, nextStatus) => {
    try {
      setBusy(true);
      const res = await apiClient.patch(`/purchase-orders/${poId}/status`, { status: nextStatus });
      if (res.data?.success) {
        showToast(res.data.message || `Order updated to ${nextStatus}`, "success");
        await loadOrders();
        await openOrderDetails(poId);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Status update failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handlePick = async (poId) => {
    try {
      setBusy(true);
      const res = await apiClient.post(`/warehouse/purchase-orders/${poId}/pick`, {});
      if (res.data?.success) {
        showToast(res.data.message, "success");
        await loadOrders();
        await openOrderDetails(poId);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Pick failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handlePack = async (poId) => {
    try {
      setBusy(true);
      const res = await apiClient.post(`/warehouse/purchase-orders/${poId}/pack`, {});
      if (res.data?.success) {
        showToast(res.data.message, "success");
        await loadOrders();
        await openOrderDetails(poId);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Pack failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDispatch = async (poId, markDelivered = false) => {
    try {
      setBusy(true);
      const res = await apiClient.post(`/warehouse/purchase-orders/${poId}/dispatch`, { markDelivered });
      if (res.data?.success) {
        showToast(res.data.message, "success");
        await loadOrders();
        await openOrderDetails(poId);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Dispatch failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPickup = async (poId) => {
    try {
      setBusy(true);
      const res = await apiClient.post(`/warehouse/purchase-orders/${poId}/pickup-verify`, {
        pickupCode: pickupCodeInput,
      });
      if (res.data?.success) {
        showToast(res.data.message, "success");
        await loadOrders();
        await openOrderDetails(poId);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Pickup verification failed", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10px] font-black uppercase tracking-wider mb-1">
            Shop Owner Wholesale Queue
          </span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Wholesale Orders</h1>
          <p className="text-xs text-slate-600">
            Review incoming shop owner orders, confirm, pick, pack, and dispatch or verify pickup.
          </p>
        </div>

        <button
          type="button"
          onClick={loadOrders}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <ErrorBanner message={errorMsg} onRetry={loadOrders} />

      {/* Status Tabs with Live Counts */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STATUS_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setStatusFilter(t.id);
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
              statusFilter === t.id
                ? "bg-[#DC2626] text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-red-50/50"
            }`}
          >
            <span>{t.label}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                statusFilter === t.id ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              {counts[t.id] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {/* Search & Date Filters */}
      <div className="ruchi-glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
        <div className="sm:col-span-2 flex gap-1.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadOrders()}
              placeholder="Search Order ID or Shop Name..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs"
            />
          </div>
          <button type="button" onClick={loadOrders} className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
            Search
          </button>
        </div>
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs" />
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs" />
      </div>

      {/* Orders Table */}
      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-xs text-slate-500">Loading wholesale orders...</div>
        ) : orders.length === 0 ? (
          <EmptyState icon={Package} title="No wholesale orders found" description="Orders placed by shop owners will appear here automatically." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3.5 px-4">Order ID</th>
                  <th className="py-3.5 px-4">Shop &amp; Owner</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Items / Qty</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Fulfilment</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((po) => {
                  const totalQty = (po.items || []).reduce((s, i) => s + Number(i.ordered_qty || 0), 0);
                  return (
                    <tr key={po.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{po.po_number}</td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900">{po.shop?.name || `Shop #${po.shop_id}`}</p>
                        <p className="text-[11px] text-slate-500">{po.shop?.owner?.name || "Owner"}</p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{new Date(po.created_at).toLocaleDateString()}</td>
                      <td className="py-3.5 px-4 text-slate-700">{po.items?.length || 0} SKUs / {totalQty} qty</td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">₹{Number(po.total_amount).toFixed(2)}</td>
                      <td className="py-3.5 px-4 text-slate-600">{po.delivery_mode}</td>
                      <td className="py-3.5 px-4"><StatusBadge status={po.payment_status} /></td>
                      <td className="py-3.5 px-4"><StatusBadge status={po.status} /></td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openOrderDetails(po.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> View Details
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

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer">
            Previous
          </button>
          <span className="font-bold">Page {page} of {pagination.pages}</span>
          <button disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer">
            Next
          </button>
        </div>
      )}

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  Wholesale Order {selectedOrder.po_number}
                </h2>
                <p className="text-xs text-slate-500">
                  Placed {new Date(selectedOrder.created_at).toLocaleString()} • {selectedOrder.delivery_mode}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Shop & Payment Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-[#F8F8F8] border border-slate-200 space-y-1">
                <p className="text-[10px] font-black uppercase text-red-700">Shop &amp; Owner</p>
                <p className="font-bold text-slate-900">{selectedOrder.shop?.name}</p>
                <p className="text-slate-600">Owner: {selectedOrder.shop?.owner?.name} ({selectedOrder.shop?.owner?.phone || selectedOrder.shop?.phone})</p>
                <p className="text-slate-600">{selectedOrder.shop?.address}, {selectedOrder.shop?.city} {selectedOrder.shop?.pincode}</p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8F8F8] border border-slate-200 space-y-1.5">
                <p className="text-[10px] font-black uppercase text-red-700">Order &amp; Payment Status</p>
                <div className="flex items-center gap-2">
                  <StatusBadge status={selectedOrder.status} />
                  <StatusBadge status={selectedOrder.payment_status} />
                </div>
                <p className="font-black text-base text-slate-900">Total: ₹{Number(selectedOrder.total_amount).toFixed(2)}</p>
                {selectedOrder.notes && <p className="text-slate-600">Notes: {selectedOrder.notes}</p>}
              </div>
            </div>

            {/* Items */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <div className="divide-y divide-slate-100 text-xs">
                {(selectedOrder.items || []).map((item) => (
                  <div key={item.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={resolveImageUrl(item.product?.image, item.product?.category?.image)}
                        alt={item.name}
                        onError={(e) => {
                          if (!e.currentTarget.src.endsWith(FALLBACK_PRODUCT_IMAGE)) {
                            e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                          }
                        }}
                        className="w-11 h-11 rounded-xl object-contain bg-slate-50 border border-slate-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-500">SKU: {item.sku || `SKU-${item.product_id}`} • Qty: {item.ordered_qty} × ₹{Number(item.unit_price).toFixed(2)}</p>
                      </div>
                    </div>
                    <strong className="text-slate-900">₹{Number(item.total_price).toFixed(2)}</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Operational Workflow Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              {["SUBMITTED", "UNDER_REVIEW"].includes(selectedOrder.status) && canConfirm && (
                <button type="button" disabled={busy} onClick={() => handleStatusUpdate(selectedOrder.id, "CONFIRMED")} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <CheckCircle2 className="w-4 h-4" /> Confirm Order
                </button>
              )}
              {["SUBMITTED", "UNDER_REVIEW"].includes(selectedOrder.status) && !canConfirm && (
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                  Awaiting Warehouse Manager / Admin Confirmation
                </span>
              )}
              {["CONFIRMED", "PAID"].includes(selectedOrder.status) && (
                <button type="button" disabled={busy} onClick={() => handlePick(selectedOrder.id)} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                  Start Picking
                </button>
              )}
              {["CONFIRMED", "PAID", "PICKING", "PARTIALLY_FULFILLED"].includes(selectedOrder.status) && (
                <button type="button" disabled={busy} onClick={() => handlePack(selectedOrder.id)} className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-bold cursor-pointer">
                  Pack &amp; Ready
                </button>
              )}
              {selectedOrder.status === "READY_FOR_DISPATCH" && (
                <button type="button" disabled={busy} onClick={() => handleDispatch(selectedOrder.id, false)} className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Truck className="w-4 h-4" /> Dispatch Order
                </button>
              )}
              {selectedOrder.status === "IN_TRANSIT" && (
                <button type="button" disabled={busy} onClick={() => handleDispatch(selectedOrder.id, true)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">
                  Mark Delivered
                </button>
              )}
              {selectedOrder.status === "READY_FOR_PICKUP" && (
                <div className="flex items-center gap-2">
                  <input value={pickupCodeInput} onChange={(e) => setPickupCodeInput(e.target.value)} placeholder="Enter Pickup Code" className="px-3 py-2 rounded-xl border border-[#191919]/25 text-xs" />
                  <button type="button" disabled={busy} onClick={() => handleVerifyPickup(selectedOrder.id)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <Store className="w-4 h-4" /> Verify Pickup
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WarehouseOrdersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-slate-500">Loading Wholesale Orders...</div>}>
      <WarehouseOrdersContent />
    </Suspense>
  );
}
