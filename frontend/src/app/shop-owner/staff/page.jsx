"use client";

import React, { useEffect, useState } from "react";
import { Users, Plus, Power } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

const ROLES = [
  { id: "STORE_MANAGER", label: "Store Manager" },
  { id: "ORDER_MANAGER", label: "Order Manager" },
  { id: "INVENTORY_MANAGER", label: "Inventory Manager" },
  { id: "CASHIER", label: "Cashier" },
  { id: "READ_ONLY", label: "Read-only Staff" },
];

export default function ShopOwnerStaffPage() {
  const { showToast } = useToast();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", email: "", staffRole: "CASHIER" });

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/shop-owner/staff");
      if (res.data?.success) setStaff(res.data.data?.staff || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load shop staff");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post("/shop-owner/staff", form);
      showToast("Staff member added", "success");
      setForm({ name: "", phone: "", email: "", staffRole: "CASHIER" });
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to add staff", "error");
    }
  };

  const toggleActive = async (m) => {
    try {
      await apiClient.put(`/shop-owner/staff/${m.id}`, { isActive: !m.is_active });
      showToast(`Staff ${!m.is_active ? "activated" : "deactivated"}`, "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Update failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Shop Staff &amp; Permissions</h1>
        <p className="text-xs text-[#6B7280]">Manage store-scoped staff roles and access status</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <form onSubmit={handleAdd} className="ruchi-glass-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs">
        <input required placeholder="Staff Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl" />
        <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 rounded-xl" />
        <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-xl" />
        <select value={form.staffRole} onChange={(e) => setForm({ ...form, staffRole: e.target.value })} className="px-3 py-2 rounded-xl font-bold">
          {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
        <button type="submit" className="py-2.5 px-4 rounded-xl bg-[#DC2626] text-white font-extrabold flex items-center justify-center gap-1 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Add Staff
        </button>
      </form>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading staff...</div>
        ) : staff.length === 0 ? (
          <EmptyState icon={Users} title="No Staff Members" description="Add store managers, order managers, or cashiers above." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr><th className="p-3">Name</th><th className="p-3">Contact</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3 text-right">Toggle</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {staff.map((m) => (
                  <tr key={m.id}>
                    <td className="p-3 font-bold">{m.name}</td>
                    <td className="p-3 text-[#6B7280]">{m.phone || m.email || "-"}</td>
                    <td className="p-3 font-bold text-[#DC2626]">{m.staff_role}</td>
                    <td className="p-3"><StatusBadge status={m.is_active ? "APPROVED" : "REJECTED"} /></td>
                    <td className="p-3 text-right">
                      <button type="button" onClick={() => toggleActive(m)} className="p-1.5 rounded-lg bg-[#F8F8F8] border border-[#191919]/20 cursor-pointer">
                        <Power className="w-3.5 h-3.5" />
                      </button>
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
