"use client";

import React, { useEffect, useState } from "react";
import { Users, ShieldCheck } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { ErrorBanner, EmptyState } from "../../../components/portal/PortalUI";

export default function WarehouseStaffPage() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/warehouse/staff");
      if (res.data?.success) setStaff(res.data.data?.staff || []);
    } catch (err) {
      setError(err.response?.data?.message || "Manager or Admin role required to view warehouse staff directory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Staff & Permissions</h1>
        <p className="text-xs text-[#6B7280]">
          Role-based access control: Staff cannot approve their own stock adjustments; Manager/Admin review & approve
        </p>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading staff...</div>
        ) : staff.length === 0 ? (
          <EmptyState icon={Users} title="No Staff Listed" description="No warehouse staff records available." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Email / Phone</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Permissions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {staff.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3 font-bold text-[#191919]">{u.name}</td>
                    <td className="p-3 text-[#6B7280]">{u.email || u.phone}</td>
                    <td className="p-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#DC2626]/10 text-[#DC2626] text-[10px] font-black uppercase inline-flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> {u.role}
                      </span>
                    </td>
                    <td className="p-3 text-[#6B7280]">
                      {u.role === "WAREHOUSE_STAFF"
                        ? "Receiving, Picking, Packing, Dispatch, Submit Adjustments"
                        : "Full Warehouse Ops + Adjustment Approvals + Locations + Staff"}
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
