"use client";

import React, { useState, useEffect } from "react";
import { ClipboardCheck, CheckCircle2, XCircle } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge } from "../../../components/portal/PortalUI";

export default function WarehouseAdjustmentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [balances, setBalances] = useState([]);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({ balanceId: "", countedQty: "", reason: "Physical Cycle Count", notes: "" });

  const isManager = ["WAREHOUSE_MANAGER", "ADMIN"].includes(user?.role);

  const loadData = async () => {
    try {
      const [whRes, adjRes] = await Promise.all([
        apiClient.get("/warehouse/dashboard"),
        apiClient.get("/warehouse/adjustments"),
      ]);
      const bals = whRes.data?.data?.balances || [];
      setBalances(bals);
      if (bals[0]?.id && !form.balanceId) setForm((f) => ({ ...f, balanceId: String(bals[0].id) }));
      setRequests(adjRes.data?.data?.requests || []);
    } catch {
      showToast("Failed to load stock adjustments", "error");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post("/warehouse/adjustments", {
        balanceId: Number(form.balanceId),
        countedQty: Number(form.countedQty),
        reason: form.reason,
        notes: form.notes,
      });
      if (res.data?.success) {
        showToast(res.data.message, "success");
        setForm((f) => ({ ...f, countedQty: "", notes: "" }));
        loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Submission failed", "error");
    }
  };

  const handleReview = async (id, decision) => {
    try {
      const res = await apiClient.post(`/warehouse/adjustments/${id}/review`, {
        decision,
        decisionNotes: `${decision} by ${user?.role}`,
      });
      if (res.data?.success) {
        showToast(res.data.message, "success");
        loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Review failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Stock Adjustment Approvals</h1>
        <p className="text-xs text-slate-600">
          Warehouse staff submit physical count requests; only a Warehouse Manager (non-requester) can approve or reject.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="ruchi-glass-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">Warehouse Stock Item</label>
          <select value={form.balanceId} onChange={(e) => setForm({ ...form, balanceId: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs" required>
            <option value="">Select item...</option>
            {balances.map((b) => (
              <option key={b.id} value={b.id}>{b.product?.name} (Recorded: {b.physical_qty})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">Counted Qty</label>
          <input type="number" min="0" value={form.countedQty} onChange={(e) => setForm({ ...form, countedQty: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs font-bold" required />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">Reason</label>
          <input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs" required />
        </div>
        <button type="submit" className="py-2.5 px-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
          <ClipboardCheck className="w-3.5 h-3.5" /> Submit Request
        </button>
      </form>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="divide-y divide-slate-100 text-xs">
          {requests.length === 0 ? (
            <div className="p-8 text-center text-slate-500">No stock adjustment requests yet.</div>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900">
                    {r.product?.name || `Product #${r.product_id}`} • Recorded: {r.recorded_qty} → Counted: {r.counted_qty} ({r.difference_qty >= 0 ? `+${r.difference_qty}` : r.difference_qty})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Reason: {r.reason} • Requested by {r.requestedBy?.name || `User #${r.requested_by_id}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.status} />
                  {isManager && r.status === "PENDING" && r.requested_by_id !== user?.id && (
                    <>
                      <button type="button" onClick={() => handleReview(r.id, "APPROVED")} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                        <CheckCircle2 className="w-3 h-3" /> Approve
                      </button>
                      <button type="button" onClick={() => handleReview(r.id, "REJECTED")} className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                        <XCircle className="w-3 h-3" /> Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
