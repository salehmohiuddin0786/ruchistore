"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Truck, Plus, PackagePlus } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { ErrorBanner, StatusBadge, EmptyState } from "../../../components/portal/PortalUI";

export default function WarehouseSuppliersPage() {
  const { showToast } = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [spos, setSpos] = useState([]);
  const [warehouseId, setWarehouseId] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [supForm, setSupForm] = useState({ name: "", code: "", contactName: "", phone: "", email: "", gstin: "", address: "" });
  const [poForm, setPoForm] = useState({ supplierId: "", totalAmount: "", notes: "" });

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [sRes, poRes, dashRes] = await Promise.all([
        apiClient.get("/suppliers"),
        apiClient.get("/suppliers/purchase-orders"),
        apiClient.get("/warehouse/dashboard"),
      ]);
      const supList = sRes.data?.data?.suppliers || [];
      setSuppliers(supList);
      setSpos(poRes.data?.data?.supplierPurchaseOrders || []);
      if (dashRes.data?.data?.warehouse?.id) setWarehouseId(dashRes.data.data.warehouse.id);
      if (!poForm.supplierId && supList[0]?.id) setPoForm((f) => ({ ...f, supplierId: String(supList[0].id) }));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load suppliers and purchase orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post("/suppliers", supForm);
      showToast("Supplier created", "success");
      setSupForm({ name: "", code: "", contactName: "", phone: "", email: "", gstin: "", address: "" });
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to create supplier", "error");
    }
  };

  const handleCreateSpo = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post("/suppliers/purchase-orders", {
        supplierId: Number(poForm.supplierId),
        warehouseId,
        totalAmount: Number(poForm.totalAmount || 0),
        notes: poForm.notes,
      });
      showToast("Supplier Purchase Order created", "success");
      setPoForm((f) => ({ ...f, totalAmount: "", notes: "" }));
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to create PO", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919]">Suppliers & Purchase Orders</h1>
          <p className="text-xs text-[#6B7280]">Manage vendor directory and raise supplier POs; stock increases only upon Goods Receipt</p>
        </div>
        <Link
          href="/warehouse/receiving"
          className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold flex items-center gap-2 shrink-0"
        >
          <PackagePlus className="w-4 h-4" /> Record Goods Receipt
        </Link>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleCreateSupplier} className="ruchi-glass-card rounded-2xl p-5 space-y-3 text-xs">
          <h2 className="text-sm font-black text-[#191919]">Add Supplier</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Supplier Name *" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]" />
            <input required placeholder="Code (e.g. SUP-01) *" value={supForm.code} onChange={(e) => setSupForm({ ...supForm, code: e.target.value.toUpperCase() })} className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-mono" />
            <input placeholder="Contact Person" value={supForm.contactName} onChange={(e) => setSupForm({ ...supForm, contactName: e.target.value })} className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]" />
            <input placeholder="Phone" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]" />
            <input placeholder="Email" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]" />
            <input placeholder="GSTIN" value={supForm.gstin} onChange={(e) => setSupForm({ ...supForm, gstin: e.target.value.toUpperCase() })} className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-mono" />
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#191919] text-white font-bold flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Create Supplier
          </button>
        </form>

        <form onSubmit={handleCreateSpo} className="ruchi-glass-card rounded-2xl p-5 space-y-3 text-xs">
          <h2 className="text-sm font-black text-[#191919]">Create Supplier Purchase Order</h2>
          <select
            required
            value={poForm.supplierId}
            onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-semibold"
          >
            <option value="">Select Supplier</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Estimated Order Amount (₹)"
            value={poForm.totalAmount}
            onChange={(e) => setPoForm({ ...poForm, totalAmount: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]"
          />
          <input
            placeholder="Notes / expected delivery"
            value={poForm.notes}
            onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#DC2626] text-white font-bold flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Raise Purchase Order
          </button>
        </form>
      </div>

      {/* Suppliers Table */}
      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB]">
          <h2 className="text-sm font-black text-[#191919]">Supplier Directory ({suppliers.length})</h2>
        </div>
        {loading ? (
          <div className="p-6 text-xs text-[#6B7280] text-center">Loading...</div>
        ) : suppliers.length === 0 ? (
          <EmptyState icon={Truck} title="No Suppliers" description="Add your first supplier above." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">Code</th>
                  <th className="p-3">Name</th>
                  <th className="p-3">Contact</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3">GSTIN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td className="p-3 font-mono font-bold">{s.code}</td>
                    <td className="p-3 font-bold text-[#191919]">{s.name}</td>
                    <td className="p-3 text-[#6B7280]">{s.contact_name || "-"}</td>
                    <td className="p-3 text-[#6B7280]">{s.phone || "-"}</td>
                    <td className="p-3 font-mono text-[#6B7280]">{s.gstin || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Supplier Purchase Orders */}
      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB]">
          <h2 className="text-sm font-black text-[#191919]">Supplier Purchase Orders ({spos.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
              <tr>
                <th className="p-3">SPO #</th>
                <th className="p-3">Supplier</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Status</th>
                <th className="p-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {spos.map((po) => (
                <tr key={po.id}>
                  <td className="p-3 font-mono font-bold text-[#191919]">{po.spo_number}</td>
                  <td className="p-3 font-semibold">{po.supplier?.name || "-"}</td>
                  <td className="p-3 font-bold">₹{Number(po.total_amount || 0).toLocaleString("en-IN")}</td>
                  <td className="p-3"><StatusBadge status={po.status} /></td>
                  <td className="p-3 text-[#6B7280]">{new Date(po.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
