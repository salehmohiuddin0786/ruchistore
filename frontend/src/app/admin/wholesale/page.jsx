"use client";

import React, { useState, useEffect } from "react";
import { IndianRupee, ShoppingBag, CheckCircle2, RefreshCw } from "lucide-react";
import apiClient from "../../../api/apiClient";

export default function AdminWholesaleFinancePage() {
  const [pnl, setPnl] = useState(null);
  const [orders, setOrders] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const loadAll = async () => {
    try {
      setLoading(true);
      const [pnlRes, poRes, setRes] = await Promise.all([
        apiClient.get("/reports/pnl").catch(() => null),
        apiClient.get("/purchase-orders").catch(() => null),
        apiClient.get("/settlements").catch(() => null),
      ]);
      if (pnlRes?.data?.success) setPnl(pnlRes.data.data?.pnl);
      if (poRes?.data?.success) setOrders(poRes.data.data?.purchaseOrders || []);
      if (setRes?.data?.success) setSettlements(setRes.data.data?.settlements || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleConfirmPO = async (id) => {
    setBusyId(`po-${id}`);
    try {
      await apiClient.patch(`/purchase-orders/${id}/status`, { status: "CONFIRMED" });
      await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveSettlement = async (id) => {
    setBusyId(`set-${id}`);
    try {
      await apiClient.post(`/settlements/${id}/approve`);
      await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-[#191919] tracking-tight">Hybrid B2B + B2C Wholesale & P&L</h1>
          <p className="text-xs text-[#6B7280]">
            Separate Gross Sales, COGS, Refunds, Commissions, Delivery Expenses, and Net Profit.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="px-3.5 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs font-bold text-[#191919] flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {pnl && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "B2C Gross Sales", value: pnl.b2cGrossSales },
            { label: "B2B Gross Sales", value: pnl.b2bGrossSales },
            { label: "COGS (Cost of Goods)", value: pnl.cogs },
            { label: "Net Profit", value: pnl.netProfit },
          ].map((card) => (
            <div key={card.label} className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase text-[#6B7280] flex items-center gap-1">
                <IndianRupee className="w-3 h-3" /> {card.label}
              </p>
              <p className="text-xl font-black text-[#191919] mt-1">₹{Number(card.value || 0).toFixed(2)}</p>
            </div>
          ))}
        </div>
      )}

      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[#DA2627]" />
          <h2 className="text-sm font-black text-[#191919]">B2B Purchase Orders</h2>
        </div>
        {loading ? (
          <div className="p-6 text-xs text-[#6B7280]">Loading...</div>
        ) : orders.length === 0 ? (
          <div className="p-6 text-xs text-[#6B7280]">No B2B purchase orders yet.</div>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {orders.map((po) => (
              <div key={po.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-bold text-[#191919]">
                    {po.po_number} • {po.shop?.name || `Shop #${po.shop_id}`}
                  </p>
                  <p className="text-[#6B7280]">
                    {po.delivery_mode} • ₹{Number(po.total_amount).toFixed(2)} • {po.status}
                  </p>
                </div>
                {["SUBMITTED", "UNDER_REVIEW"].includes(po.status) && (
                  <button
                    type="button"
                    disabled={busyId === `po-${po.id}`}
                    onClick={() => handleConfirmPO(po.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#DA2627] hover:bg-[#B91C1C] text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Confirm PO
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-sm font-black text-[#191919]">Shop Settlement Requests</h2>
        </div>
        {settlements.length === 0 ? (
          <div className="p-6 text-xs text-[#6B7280]">No shop settlement requests found.</div>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {settlements.map((s) => (
              <div key={s.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-bold text-[#191919]">
                    {s.reference_id} • {s.shop?.name || `Shop #${s.shop_id}`}
                  </p>
                  <p className="text-[#6B7280]">
                    ₹{Number(s.amount).toFixed(2)} • {s.payout_method} • {s.status}
                  </p>
                </div>
                {s.status === "PROCESSING" && (
                  <button
                    type="button"
                    disabled={busyId === `set-${s.id}`}
                    onClick={() => handleApproveSettlement(s.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    Approve Payout
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
