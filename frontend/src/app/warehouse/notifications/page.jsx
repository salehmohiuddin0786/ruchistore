"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, AlertTriangle, Info, ArrowRight } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { ErrorBanner, EmptyState } from "../../../components/portal/PortalUI";

export default function WarehouseNotificationsPage() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/warehouse/notifications");
      if (res.data?.success) setAlerts(res.data.data?.alerts || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load warehouse alerts");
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
        <h1 className="text-2xl font-black text-[#191919]">Warehouse Alerts & Notifications</h1>
        <p className="text-xs text-[#6B7280]">Live operational alerts for low stock, expiry, pending approvals, and wholesale orders</p>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Loading alerts...</div>
        ) : alerts.length === 0 ? (
          <EmptyState icon={Bell} title="No Active Alerts" description="All stock levels, orders, and approvals are up to date." />
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {alerts.map((a) => (
              <Link key={a.id} href={a.href || "/warehouse/dashboard"} className="p-4 flex items-center justify-between gap-3 hover:bg-[#F8F8F8] text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  {a.severity === "info" ? (
                    <Info className="w-4 h-4 text-[#2563EB] shrink-0" />
                  ) : (
                    <AlertTriangle className={`w-4 h-4 shrink-0 ${a.severity === "critical" ? "text-[#DC2626]" : "text-[#F59E0B]"}`} />
                  )}
                  <span className="font-bold text-[#191919] truncate">{a.title}</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#6B7280] shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
