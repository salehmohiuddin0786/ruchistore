"use client";

import React, { useState, useEffect } from "react";
import { RefreshCw, CheckCircle2, RotateCcw, PackageCheck, FileText, X } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";

export default function ShopOwnerPurchaseOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [invoiceModal, setInvoiceModal] = useState(null);

  const handleViewInvoice = async (poId) => {
    try {
      setBusyId(poId);
      const res = await apiClient.get(`/invoices/B2B/${poId}`);
      if (res.data?.success) {
        setInvoiceModal(res.data.data?.invoice);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load invoice", "error");
    } finally {
      setBusyId(null);
    }
  };

  const loadOrders = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/purchase-orders");
      if (res.data?.success) {
        setOrders(res.data.data?.purchaseOrders || []);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load purchase orders", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleConfirmReceipt = async (poId) => {
    try {
      setBusyId(poId);
      const res = await apiClient.post(`/purchase-orders/${poId}/confirm-receipt`);
      if (res.data?.success) {
        showToast(res.data.message || "Goods receipt confirmed", "success");
        loadOrders();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to confirm receipt", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleReorder = async (poId) => {
    try {
      setBusyId(poId);
      const res = await apiClient.post(`/purchase-orders/${poId}/reorder`);
      if (res.data?.success) {
        showToast("Items added to B2B Wholesale Cart", "success");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Reorder failed", "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black uppercase tracking-wider mb-1">
            B2B Procurement
          </span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Wholesale Purchase Orders</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Track Ruchi Store wholesale orders, confirm goods receipt into Ruchi-Supplied stock, or reorder.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-xs text-slate-500">Loading purchase orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <PackageCheck className="w-10 h-10 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-slate-900">No wholesale purchase orders yet</p>
            <p className="text-xs text-slate-500">Visit B2B Wholesale to place your first bulk stock order.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3.5 px-4">PO Number</th>
                  <th className="py-3.5 px-4">Mode</th>
                  <th className="py-3.5 px-4">Items</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {po.po_number}
                      {po.pickup_code && (
                        <span className="block text-[10px] text-rose-700 font-mono">
                          Pickup Code: {po.pickup_code}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{po.delivery_mode}</td>
                    <td className="py-3.5 px-4 text-slate-600">{po.items?.length || 0} SKUs</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">₹{Number(po.total_amount).toFixed(2)}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 text-[10px] font-bold">
                        {po.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      {["DELIVERED", "COLLECTED"].includes(po.status) && !po.receipt_confirmed_at && (
                        <button
                          type="button"
                          disabled={busyId === po.id}
                          onClick={() => handleConfirmReceipt(po.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Receipt
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === po.id}
                        onClick={() => handleViewInvoice(po.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" /> Invoice
                      </button>
                      <button
                        type="button"
                        disabled={busyId === po.id}
                        onClick={() => handleReorder(po.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Reorder
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {invoiceModal && (
        <div className="fixed inset-0 z-50 bg-[#191919]/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">Tax Invoice {invoiceModal.invoice_number}</h3>
              <button type="button" onClick={() => setInvoiceModal(null)} className="p-1 text-slate-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span>Subtotal</span><strong>₹{Number(invoiceModal.subtotal).toFixed(2)}</strong></div>
              <div className="flex justify-between"><span>Discount</span><strong>-₹{Number(invoiceModal.discount_amount || 0).toFixed(2)}</strong></div>
              <div className="flex justify-between"><span>GST / Tax</span><strong>₹{Number(invoiceModal.tax_amount || 0).toFixed(2)}</strong></div>
              <div className="flex justify-between"><span>Shipping</span><strong>₹{Number(invoiceModal.shipping_amount || 0).toFixed(2)}</strong></div>
              <div className="flex justify-between text-sm font-black border-t border-slate-100 pt-2">
                <span>Total</span><span>₹{Number(invoiceModal.total_amount).toFixed(2)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
            >
              Print / Save PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
