"use client";

import React, { useEffect, useState } from "react";
import { Truck, CheckCircle2 } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function DeliveryTransfersPage() {
  const { showToast } = useToast();
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/stock-transfers");
      if (res.data?.success) setTransfers(res.data.data?.transfers || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load warehouse stock deliveries");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id, deliveryStatus) => {
    try {
      const res = await apiClient.post(`/stock-transfers/${id}/delivery`, { deliveryStatus });
      showToast(res.data?.message || `Updated to ${deliveryStatus}`, "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update delivery", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Warehouse Stock Deliveries</h1>
        <p className="text-xs text-[#6B7280]">Assigned warehouse-to-shop stock dispatches; confirming delivery automatically updates shop stock</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading assigned stock transfers...</div>
        ) : transfers.length === 0 ? (
          <EmptyState icon={Truck} title="No Warehouse Deliveries Assigned" description="Warehouse-to-shop stock dispatches assigned to you appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr><th className="p-3">Transfer / Dispatch</th><th className="p-3">Destination Shop</th><th className="p-3">Items</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {transfers.map((t) => (
                  <tr key={t.id}>
                    <td className="p-3 font-mono font-bold">{t.transfer_number} / {t.dispatch_reference || "-"}</td>
                    <td className="p-3 font-bold">{t.shop?.name} <span className="block text-[10px] font-normal text-[#6B7280]">{t.shop?.address}</span></td>
                    <td className="p-3">{(t.items || []).map((i) => `${i.product_name} ×${i.dispatched_qty}`).join(", ")}</td>
                    <td className="p-3"><StatusBadge status={t.delivery_status} /></td>
                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      {t.delivery_status === "ASSIGNED" && <button type="button" onClick={() => updateStatus(t.id, "PICKED_UP")} className="px-3 py-1 rounded-lg bg-[#2563EB] text-white font-bold cursor-pointer">Pick Up</button>}
                      {["PICKED_UP", "IN_TRANSIT", "ARRIVED"].includes(t.delivery_status) && (
                        <button type="button" onClick={() => updateStatus(t.id, "DELIVERED")} className="px-3 py-1 rounded-lg bg-[#16A34A] text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                          <CheckCircle2 className="w-3 h-3" /> Confirm Delivered
                        </button>
                      )}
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
