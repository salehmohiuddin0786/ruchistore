"use client";

import React, { useState, useEffect } from "react";
import {
  ShoppingBag,
  CheckCircle2,
  Clock,
  Printer,
  ChevronRight,
  Package,
  Bike,
  UserCheck,
  X,
  Phone,
  AlertCircle,
  Sparkles,
  Search,
  RefreshCw,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { PageHeader, StatusBadge, EmptyState, Button } from "../../../components/portal/PortalUI";

export default function ShopOwnerOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  // Delivery Partner Assignment State
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedOrderForAssign, setSelectedOrderForAssign] = useState(null);
  const [partners, setPartners] = useState([]);
  const [loadingPartners, setLoadingPartners] = useState(false);
  const [selectedPartnerId, setSelectedPartnerId] = useState(null);
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/shop-owner/orders");
      if (res.data?.success) {
        setOrders(res.data.data?.orders || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      setUpdatingId(orderId);
      const res = await apiClient.put(`/shop-owner/orders/${orderId}/status`, {
        status: newStatus,
      });
      if (res.data?.success) {
        showToast(`Order marked as ${String(newStatus || "").replace(/_/g, " ")}!`, "success");
        loadOrders();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update order status", "error");
    } finally {
      setUpdatingId(null);
    }
  };

  // Open delivery partner assignment modal
  const openAssignModal = async (order) => {
    setSelectedOrderForAssign(order);
    setSelectedPartnerId(order.deliveryPartnerId || order.deliveryPartner?.id || null);
    setIsAssignModalOpen(true);
    try {
      setLoadingPartners(true);
      const res = await apiClient.get("/shop-owner/delivery-partners");
      if (res.data?.success) {
        setPartners(res.data.data?.partners || []);
      }
    } catch (err) {
      showToast("Could not load delivery partners", "error");
    } finally {
      setLoadingPartners(false);
    }
  };

  // Confirm delivery partner assignment
  const handleConfirmAssign = async () => {
    if (!selectedOrderForAssign || !selectedPartnerId) {
      showToast("Please select a delivery partner", "error");
      return;
    }

    try {
      setAssigning(true);
      const res = await apiClient.post(
        `/shop-owner/orders/${selectedOrderForAssign.id}/assign-delivery`,
        { deliveryPartnerId: selectedPartnerId }
      );

      if (res.data?.success) {
        showToast(res.data.message || "Delivery partner assigned successfully!", "success");
        setIsAssignModalOpen(false);
        setSelectedOrderForAssign(null);
        setSelectedPartnerId(null);
        loadOrders();
      } else {
        showToast(res.data?.message || "Failed to assign delivery partner", "error");
      }
    } catch (err) {
      showToast(
        err.response?.data?.message || "Error assigning delivery partner",
        "error"
      );
    } finally {
      setAssigning(false);
    }
  };

  const filtered = orders.filter((o) => {
    const status = String(o.orderStatus || o.order_status || "").toUpperCase();
    if (tab === "new" && !["PLACED", "CONFIRMED"].includes(status)) return false;
    if (tab === "packing" && status !== "PACKING") return false;
    if (tab === "ready" && !["READY_FOR_PICKUP", "ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"].includes(status)) return false;
    if (tab === "delivered" && status !== "DELIVERED") return false;
    if (tab === "cancelled" && !["CANCELLED", "REJECTED"].includes(status)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${o.orderNumber || o.id} ${o.user?.name || ""} ${o.recipientName || ""} ${o.user?.phone || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Retail Fulfillment"
        title="Store Orders"
        subtitle="Accept, pack, and assign delivery partners for 10-15 minute hyperlocal delivery"
        actions={
          <Button variant="secondary" onClick={loadOrders} loading={loading}>
            <RefreshCw className="w-4 h-4" /> Refresh
          </Button>
        }
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-[#E5E7EB] shadow-xs overflow-x-auto no-scrollbar max-w-full">
          {["all", "new", "packing", "ready", "delivered", "cancelled"].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer whitespace-nowrap ${
                tab === t
                  ? "bg-[#DC2626] text-white shadow-xs"
                  : "text-[#6B7280] hover:text-[#191919]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order # or customer..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-xs"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-44 rounded-3xl bg-white border border-[#E5E7EB] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={`No ${tab === "all" ? "" : tab + " "}orders found`}
          description="Orders placed by customers matching your filter will appear here."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const hasPartner = Boolean(order.deliveryPartner);
            const canAssign = ["PLACED", "CONFIRMED", "PACKING", "READY_FOR_PICKUP", "ASSIGNED"].includes(order.orderStatus);

            return (
              <div
                key={order.id}
                className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4"
              >
                {/* Order Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#DC2626]/10 text-[#DC2626] flex items-center justify-center font-bold">
                      #{order.id}
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-slate-900">
                        Order #{order.orderNumber || order.id}
                      </h3>
                      {order.recipientName || order.recipient_name ? (
                        <p className="text-[11px] text-[#DC2626] font-bold">
                          🎁 Deliver To: {order.recipientName || order.recipient_name} (📞 +91 {order.recipientPhone || order.recipient_phone}){" "}
                          <span className="text-slate-400 font-normal">
                            • Buyer: {order.user?.name || order.customer?.name || "Customer"} • {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-500 font-medium">
                          Customer: {order.user?.name || order.customer?.name || "Customer"} {order.user?.phone ? `(📞 +91 ${order.user.phone})` : ""} • {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <StatusBadge status={order.orderStatus || order.order_status || "PLACED"} />
                    <span className="text-base font-black text-[#191919]">
                      ₹{order.totalAmount || order.total_amount || 0}
                    </span>
                  </div>
                </div>

                {/* Delivery Partner Assignment Banner */}
                {hasPartner ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#DC2626]/10 border border-[#DC2626]/30 text-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#DC2626] text-white flex items-center justify-center font-bold shrink-0">
                        <Bike className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-[#191919]">
                            Rider: {order.deliveryPartner?.user?.name || "Assigned Partner"}
                          </p>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[#DC2626]/15 text-[#DC2626]">
                            {order.deliveryPartner?.vehicle_type || order.deliveryPartner?.vehicleType || "BIKE"}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#DC2626] mt-0.5 flex items-center gap-2">
                          <span>📞 {order.deliveryPartner?.user?.phone || "N/A"}</span>
                          {order.deliveryPartner?.user?.email && <span>• {order.deliveryPartner?.user?.email}</span>}
                        </p>
                      </div>
                    </div>
                    {canAssign && (
                      <button
                        onClick={() => openAssignModal(order)}
                        className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#DC2626]/10 text-[#DC2626] border border-[#DC2626]/30 font-bold text-xs shadow-2xs transition-colors cursor-pointer self-start sm:self-center"
                      >
                        Change Rider
                      </button>
                    )}
                  </div>
                ) : (
                  canAssign && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                          <AlertCircle className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-bold">No delivery partner assigned yet</p>
                          <p className="text-[11px] text-amber-700">Assign a rider now so they can head to your store immediately.</p>
                        </div>
                      </div>
                      <button
                        onClick={() => openAssignModal(order)}
                        className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5 self-start sm:self-center"
                      >
                        <Bike className="w-4 h-4" />
                        Assign Delivery Partner
                      </button>
                    </div>
                  )
                )}

                {/* Items Packing Checklist */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Packing List ({order.items?.length || 0} items):
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    {order.items?.map((item) => (
                      <div key={item.id} className="flex justify-between items-center py-1">
                        <span className="text-slate-800 font-semibold">
                          • {item.quantity}x {item.name || item.product?.name || "Grocery Item"}
                        </span>
                        <span className="text-slate-500 font-mono">₹{item.totalPrice}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons for Order Progress */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                  <div className="text-xs text-slate-500">
                    Payment: <strong>{order.paymentMethod}</strong> ({order.paymentStatus})
                  </div>

                  <div className="flex items-center gap-2">
                    {order.orderStatus === "PLACED" && (
                      <button
                        onClick={() => handleUpdateStatus(order.id, "CONFIRMED")}
                        disabled={updatingId === order.id}
                        className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                      >
                        Accept Order
                      </button>
                    )}

                    {order.orderStatus === "CONFIRMED" && (
                      <button
                        onClick={() => handleUpdateStatus(order.id, "PACKING")}
                        disabled={updatingId === order.id}
                        className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                      >
                        Start Packing Items
                      </button>
                    )}

                    {order.orderStatus === "PACKING" && (
                      <button
                        onClick={() => handleUpdateStatus(order.id, "READY_FOR_PICKUP")}
                        disabled={updatingId === order.id}
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md shadow-emerald-600/20 transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Sealed & Ready for Pickup
                      </button>
                    )}

                    {canAssign && (
                      <button
                        onClick={() => openAssignModal(order)}
                        className="px-3.5 py-2 rounded-xl bg-[#DC2626]/10 hover:bg-[#DC2626]/15 text-[#DC2626] font-bold text-xs border border-[#DC2626]/30 transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Bike className="w-4 h-4" />
                        {hasPartner ? "Reassign Rider" : "Assign Rider"}
                      </button>
                    )}

                    {order.orderStatus === "DELIVERED" && (
                      <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                        ✓ Fulfilled
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delivery Partner Selection Modal */}
      {isAssignModalOpen && selectedOrderForAssign && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Assign Delivery Partner</h3>
                <p className="text-xs text-slate-500">
                  Order #{selectedOrderForAssign.orderNumber || selectedOrderForAssign.id} • ₹{selectedOrderForAssign.totalAmount || selectedOrderForAssign.total_amount || 0}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAssignModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingPartners ? (
              <div className="py-8 text-center space-y-2">
                <div className="animate-spin w-6 h-6 border-3 border-[#DC2626]/30 border-t-transparent rounded-full mx-auto" />
                <p className="text-xs text-slate-500">Finding available delivery partners...</p>
              </div>
            ) : partners.length === 0 ? (
              <div className="py-8 text-center space-y-2 bg-slate-50 rounded-2xl border border-slate-100 p-4">
                <Bike className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-700">No approved delivery partners found</p>
                <p className="text-[11px] text-slate-400">All registered partners are currently offline or busy.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Select Delivery Executive:
                </p>
                <div className="space-y-2">
                  {partners.map((partner) => {
                    const isCurrent =
                      selectedOrderForAssign.deliveryPartnerId === partner.id ||
                      selectedOrderForAssign.deliveryPartner?.id === partner.id;
                    const isSelected = selectedPartnerId === partner.id;

                    return (
                      <div
                        key={partner.id}
                        onClick={() => setSelectedPartnerId(partner.id)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? "border-[#DC2626]/30 bg-[#DC2626]/10 shadow-xs ring-2 ring-[#DC2626]/20"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold relative shrink-0">
                            <Bike className="w-5 h-5 text-[#DC2626]" />
                            {partner.isOnline && (
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white absolute top-0 right-0" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900">{partner.name}</span>
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                {partner.vehicleType}
                              </span>
                              {isCurrent && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#DC2626]/15 text-[#DC2626]">
                                  Currently Assigned
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              📞 {partner.phone} • ⭐ {partner.rating} ({partner.totalDeliveries} deliveries)
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {partner.isOnline ? (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                              Online
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                              Offline
                            </span>
                          )}
                          <div
                            className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              isSelected
                                ? "border-[#DC2626]/30 bg-[#DC2626]"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAssignModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedPartnerId || assigning}
                onClick={handleConfirmAssign}
                className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs shadow-md shadow-[#DC2626]/25 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none transition-all cursor-pointer flex items-center gap-1.5"
              >
                {assigning ? (
                  <span>Assigning Rider...</span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm Assignment</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
