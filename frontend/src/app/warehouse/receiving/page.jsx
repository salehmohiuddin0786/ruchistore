"use client";

import React, { useState, useEffect } from "react";
import { PackagePlus, CheckCircle2 } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { ErrorBanner } from "../../../components/portal/PortalUI";

export default function WarehouseReceivingPage() {
  const { showToast } = useToast();
  const [warehouses, setWarehouses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    warehouseId: "",
    supplierId: "",
    productId: "",
    receivedQty: "10",
    damagedQty: "0",
    unitCost: "",
    batchNumber: "",
    expiryDate: "",
    notes: "",
  });

  useEffect(() => {
    const loadRefs = async () => {
      try {
        const [whRes, supRes, prodRes] = await Promise.all([
          apiClient.get("/warehouse/dashboard"),
          apiClient.get("/suppliers").catch(() => null),
          apiClient.get("/products?limit=50"),
        ]);
        const whList = whRes.data?.data?.warehouses || [];
        setWarehouses(whList);
        if (whList[0]?.id) setForm((f) => ({ ...f, warehouseId: String(whList[0].id) }));
        setSuppliers(supRes?.data?.data?.suppliers || []);
        setProducts(prodRes.data?.data?.products || []);
      } catch (err) {
        setErrorMsg(err.response?.data?.message || "Failed to load receiving references");
      }
    };
    loadRefs();
  }, []);

  const handleSubmitGRN = async (e) => {
    e.preventDefault();
    if (!form.warehouseId || !form.productId) {
      showToast("Please select a warehouse and product", "error");
      return;
    }
    try {
      setSubmitting(true);
      const res = await apiClient.post("/warehouse/goods-receipts", {
        warehouseId: Number(form.warehouseId),
        supplierId: form.supplierId ? Number(form.supplierId) : null,
        notes: form.notes,
        items: [
          {
            productId: Number(form.productId),
            receivedQty: Number(form.receivedQty || 0),
            damagedQty: Number(form.damagedQty || 0),
            unitCost: form.unitCost ? Number(form.unitCost) : null,
            batchNumber: form.batchNumber || null,
            expiryDate: form.expiryDate || null,
          },
        ],
      });
      if (res.data?.success) {
        showToast(res.data.message || "Goods Receipt posted!", "success");
        setForm((f) => ({ ...f, receivedQty: "10", damagedQty: "0", batchNumber: "", notes: "" }));
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to post Goods Receipt", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Goods Receiving (GRN)</h1>
        <p className="text-xs text-slate-600">
          Record inbound supplier deliveries, quality inspection, batch/expiry metadata, and damaged units.
        </p>
      </div>

      <ErrorBanner message={errorMsg} />

      <form onSubmit={handleSubmitGRN} className="ruchi-glass-card rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Warehouse *</label>
            <select
              required
              value={form.warehouseId}
              onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs"
            >
              <option value="">Select warehouse...</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Supplier (Optional)</label>
            <select
              value={form.supplierId}
              onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs"
            >
              <option value="">Direct / Unspecified</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Product *</label>
          <select
            required
            value={form.productId}
            onChange={(e) => setForm({ ...form, productId: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs"
          >
            <option value="">Select product...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.unit_value || p.unit})</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Accepted Qty *</label>
            <input
              type="number"
              min="0"
              required
              value={form.receivedQty}
              onChange={(e) => setForm({ ...form, receivedQty: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Damaged Qty</label>
            <input
              type="number"
              min="0"
              value={form.damagedQty}
              onChange={(e) => setForm({ ...form, damagedQty: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Unit Cost (₹)</label>
            <input
              type="number"
              step="0.01"
              value={form.unitCost}
              onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Batch Number</label>
            <input
              type="text"
              value={form.batchNumber}
              onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
              placeholder="BATCH-2026-01"
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Expiry Date</label>
            <input
              type="date"
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          {submitting ? "Posting GRN..." : "Post Goods Receipt"}
        </button>
      </form>
    </div>
  );
}
