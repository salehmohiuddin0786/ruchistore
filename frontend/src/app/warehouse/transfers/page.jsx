"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeftRight, CheckCircle2, XCircle, Truck } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function WarehouseTransfersPage() {
  const { showToast } = useToast();
  const [transfers, setTransfers] = useState([]);
  const [partners, setPartners] = useState([]);
  const [partnerMap, setPartnerMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [trRes, dpRes] = await Promise.all([
        apiClient.get("/stock-transfers"),
        apiClient.get("/shop-owner/delivery-partners").catch(() => null),
      ]);
      setTransfers(trRes.data?.data?.transfers || []);
      setPartners(dpRes?.data?.data?.deliveryPartners || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load stock transfers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleReview = async (id, decision) => {
    try {
      await apiClient.post(`/stock-transfers/${id}/review`, { decision });
      showToast(`Transfer ${decision.toLowerCase()}ed`, "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Action failed", "error");
    }
  };

  const handleDispatch = async (id) => {
    try {
      await apiClient.post(`/stock-transfers/${id}/dispatch`, {
        deliveryPartnerId: partnerMap[id] ? Number(partnerMap[id]) : null,
      });
      showToast("Stock dispatched & moved to in-transit", "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Dispatch failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Shop Stock Transfers</h1>
        <p className="text-xs text-[#6B7280]">Approve shop stock requests, prepare items, and dispatch to Delivery Partners</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading transfers...</div>
        ) : transfers.length === 0 ? (
          <EmptyState icon={ArrowLeftRight} title="No Transfer Requests" description="Incoming shop stock requests appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr><th className="p-3">Transfer #</th><th className="p-3">Shop</th><th className="p-3">Items</th><th className="p-3">Status</th><th className="p-3 text-right">Workflow Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {transfers.map((t) => (
                  <tr key={t.id}>
                    <td className="p-3 font-mono font-bold">{t.transfer_number}</td>
                    <td className="p-3 font-bold">{t.shop?.name || `Shop #${t.shop_id}`}</td>
                    <td className="p-3">{(t.items || []).map((i) => `${i.product_name} ×${i.approved_qty || i.requested_qty}`).join(", ")}</td>
                    <td className="p-3"><StatusBadge status={t.status} /></td>
                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      {t.status === "PENDING" && (
                        <>
                          <button type="button" onClick={() => handleReview(t.id, "APPROVE")} className="px-2.5 py-1 rounded-lg bg-[#16A34A] text-white font-bold inline-flex items-center gap-1 cursor-pointer"><CheckCircle2 className="w-3 h-3" /> Approve</button>
                          <button type="button" onClick={() => handleReview(t.id, "REJECT")} className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white font-bold inline-flex items-center gap-1 cursor-pointer"><XCircle className="w-3 h-3" /> Reject</button>
                        </>
                      )}
                      {["APPROVED", "PREPARING", "READY_FOR_DISPATCH"].includes(t.status) && (
                        <span className="inline-flex items-center gap-1.5">
                          <select value={partnerMap[t.id] || ""} onChange={(e) => setPartnerMap({ ...partnerMap, [t.id]: e.target.value })} className="px-2 py-1 rounded-lg text-xs">
                            <option value="">Assign Rider (optional)</option>
                            {partners.map((p) => <option key={p.id} value={p.id}>{p.user?.name || `Rider #${p.id}`}</option>)}
                          </select>
                          <button type="button" onClick={() => handleDispatch(t.id)} className="px-3 py-1 rounded-lg bg-[#DC2626] text-white font-bold inline-flex items-center gap-1 cursor-pointer"><Truck className="w-3 h-3" /> Dispatch</button>
                        </span>
                      )}
                      {t.dispatch_reference && <span className="font-mono text-[#6B7280]">{t.dispatch_reference}</span>}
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
