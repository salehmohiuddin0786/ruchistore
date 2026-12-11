"use client";

import React, { useState, useEffect } from "react";
import { ShieldCheck, RefreshCw } from "lucide-react";
import apiClient from "../../../api/apiClient";

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/reports/audit-logs?limit=50");
      if (res.data?.success) setLogs(res.data.data?.logs || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-[#191919] tracking-tight">Admin &amp; Finance Audit Logs</h1>
          <p className="text-xs text-[#6B7280]">Immutable record of settlements, credit approvals, and privileged operations.</p>
        </div>
        <button
          type="button"
          onClick={loadLogs}
          className="px-3.5 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs font-bold text-[#191919] flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 text-xs text-[#6B7280]">Loading audit logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#6B7280] space-y-2">
            <ShieldCheck className="w-8 h-8 text-[#6B7280] mx-auto" />
            <p>No audit log entries recorded yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {logs.map((l) => (
              <div key={l.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="font-bold text-[#191919]">{l.action}</p>
                  <p className="text-[#6B7280]">
                    {l.entity_type} #{l.entity_id ?? "—"} • Actor #{l.actor_id ?? "System"} ({l.role || "N/A"})
                  </p>
                </div>
                <span className="text-[11px] font-mono text-[#6B7280]">
                  {new Date(l.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
