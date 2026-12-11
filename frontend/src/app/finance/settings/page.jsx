"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Lock } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceSettingsPage() {
  const { showToast } = useToast();
  const [periods, setPeriods] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [pRes, lRes] = await Promise.all([apiClient.get("/finance-erp/periods"), apiClient.get("/reports/audit-logs?limit=40")]);
      setPeriods(pRes.data?.data?.periods || []);
      setLogs(lRes.data?.data?.logs || lRes.data?.data?.auditLogs || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load fiscal periods and audit logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const closePeriod = async (id) => {
    try {
      await apiClient.post(`/finance-erp/periods/${id}/close`);
      showToast("Fiscal period closed; new postings in this range are blocked", "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to close period", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Fiscal Periods &amp; Financial Audit Trail</h1>
        <p className="text-xs text-[#6B7280]">Manage accounting period locks and inspect immutable financial audit logs</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB]"><h2 className="text-sm font-black">Fiscal Periods</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
              <tr><th className="p-3">Period</th><th className="p-3">Start</th><th className="p-3">End</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {periods.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-bold">{p.name}</td>
                  <td className="p-3">{p.start_date}</td>
                  <td className="p-3">{p.end_date}</td>
                  <td className="p-3"><StatusBadge status={p.status === "OPEN" ? "APPROVED" : "REJECTED"} /></td>
                  <td className="p-3 text-right">
                    {p.status === "OPEN" && (
                      <button type="button" onClick={() => closePeriod(p.id)} className="px-3 py-1 rounded-lg bg-[#191919] text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                        <Lock className="w-3 h-3" /> Close Period
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB] flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#DC2626]" /><h2 className="text-sm font-black">Audit Trail</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
              <tr><th className="p-3">Time</th><th className="p-3">Action</th><th className="p-3">Entity</th><th className="p-3">User</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-3 text-[#6B7280]">{new Date(l.createdAt || l.created_at || Date.now()).toLocaleString()}</td>
                  <td className="p-3 font-bold">{l.action}</td>
                  <td className="p-3 font-mono">{l.entity_type}:{l.entity_id}</td>
                  <td className="p-3">#{l.user_id || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
