"use client";

import React, { useEffect, useState } from "react";
import { Activity, RefreshCw, CheckCircle2, AlertTriangle, RotateCcw } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatCard, StatusBadge, ErrorBanner } from "../../../components/portal/PortalUI";

export default function AdminIntegrationHealthPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/admin/integration-health");
      if (res.data?.success) setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load system integration health");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const retryEvent = async (id) => {
    try {
      await apiClient.post(`/admin/integration-events/${id}/retry`);
      showToast("Integration event retried", "success");
      load();
    } catch {
      showToast("Retry failed", "error");
    }
  };

  const m = data?.metrics || {};
  const portals = data?.portals || {};

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919]">System Integration Health</h1>
          <p className="text-xs text-[#6B7280]">Live portal connectivity, transactional outbox queue, stock transfer &amp; finance sync status</p>
        </div>
        <button type="button" onClick={load} className="px-4 py-2 rounded-xl bg-[#DA2627] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {Object.entries(portals).map(([name, status]) => (
              <div key={name} className="bg-white border border-[#E5E7EB] rounded-2xl p-3.5 flex items-center justify-between">
                <span className="text-xs font-black capitalize">{name}</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-black text-[#16A34A]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {status}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Database" value={`${data.database?.status} (${data.database?.latencyMs}ms)`} icon={Activity} tone="emerald" />
            <StatCard title="Outbox Events" value={m.totalEvents ?? 0} subtitle={`${m.failedEvents ?? 0} failed`} icon={AlertTriangle} tone={m.failedEvents > 0 ? "red" : "emerald"} />
            <StatCard title="Stock Transfers" value={`${m.pendingTransfers ?? 0} pending`} subtitle={`${m.inTransitTransfers ?? 0} in-transit • ${m.deliveredTransfers ?? 0} delivered`} icon={Activity} tone="blue" />
            <StatCard title="Finance Sync" value={m.postedFinanceTx ?? 0} subtitle={`${m.warehouseBalances ?? 0} WH / ${m.shopBalances ?? 0} Shop balances`} icon={CheckCircle2} tone="emerald" />
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-[#E5E7EB]"><h2 className="text-sm font-black">Recent Integration Outbox Events</h2></div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                  <tr><th className="p-3">Event ID</th><th className="p-3">Event</th><th className="p-3">Route</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {(data.recentEvents || []).map((e) => (
                    <tr key={e.id}>
                      <td className="p-3 font-mono font-bold">{e.event_id}</td>
                      <td className="p-3 font-semibold">{e.event_name}</td>
                      <td className="p-3 text-[#6B7280]">{e.source_portal} → {e.target_portal}</td>
                      <td className="p-3"><StatusBadge status={e.status === "PROCESSED" ? "APPROVED" : "REJECTED"} /></td>
                      <td className="p-3 text-right">
                        {e.status !== "PROCESSED" && (
                          <button type="button" onClick={() => retryEvent(e.id)} className="px-2.5 py-1 rounded-lg bg-[#DA2627] text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                            <RotateCcw className="w-3 h-3" /> Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
