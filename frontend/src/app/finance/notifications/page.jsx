"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, AlertTriangle, Info, ArrowRight } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceNotificationsPage() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/finance-erp/notifications");
      if (res.data?.success) setAlerts(res.data.data?.alerts || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load notifications");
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
        <h1 className="text-2xl font-black text-[#191919]">Financial Notifications</h1>
        <p className="text-xs text-[#6B7280]">Pending approvals, unreconciled bank statements, and budget alerts</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading alerts...</div>
        ) : alerts.length === 0 ? (
          <EmptyState icon={Bell} title="No Financial Alerts" description="All approvals and reconciliations are up to date." />
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {alerts.map((a) => (
              <Link key={a.id} href={a.href} className="p-4 flex items-center justify-between gap-3 hover:bg-[#F8F8F8] text-xs">
                <div className="flex items-center gap-3">
                  {a.severity === "warning" ? <AlertTriangle className="w-4 h-4 text-[#F59E0B]" /> : <Info className="w-4 h-4 text-[#2563EB]" />}
                  <span className="font-bold">{a.title}</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#6B7280]" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
