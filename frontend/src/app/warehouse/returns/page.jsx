"use client";

import React, { useState, useEffect } from "react";
import { RotateCcw, CheckCircle2 } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { EmptyState, StatusBadge } from "../../../components/portal/PortalUI";

export default function WarehouseReturnsPage() {
  const { showToast } = useToast();
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadReturns = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/purchase-orders?status=RETURN_REQUESTED");
      if (res.data?.success) setReturns(res.data.data?.purchaseOrders || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReturns();
  }, []);

  const handleApproveReturn = async (poId) => {
    try {
      const res = await apiClient.patch(`/purchase-orders/${poId}/status`, {
        status: "RETURNED",
        note: "Warehouse inspected and accepted B2B return",
      });
      if (res.data?.success) {
        showToast("Return marked RETURNED", "success");
        loadReturns();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update return", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Returns &amp; Quality Inspection</h1>
        <p className="text-xs text-slate-600">Inspect B2B wholesale return requests and confirm returned goods.</p>
      </div>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-xs text-slate-500">Loading return requests...</div>
        ) : returns.length === 0 ? (
          <EmptyState icon={RotateCcw} title="No pending B2B returns" description="Wholesale purchase orders with RETURN_REQUESTED status will appear here." />
        ) : (
          <div className="divide-y divide-slate-100">
            {returns.map((po) => (
              <div key={po.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{po.po_number} • {po.shop?.name}</p>
                  <StatusBadge status={po.status} />
                </div>
                <button
                  type="button"
                  onClick={() => handleApproveReturn(po.id)}
                  className="px-3 py-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve Return
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
