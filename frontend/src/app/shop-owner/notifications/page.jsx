"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, AlertTriangle, CheckCircle2, Info, Volume2, VolumeX, ArrowRight, RefreshCw } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { PageHeader, Card, EmptyState, ErrorBanner, SkeletonTable, Button } from "../../../components/portal/PortalUI";

export default function ShopOwnerNotificationsPage() {
  const [alerts, setAlerts] = useState([]);
  const [soundOn, setSoundOn] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ruchi_shop_sound_alerts");
      if (saved !== null) setSoundOn(saved === "true");
    } catch {}
    load();
  }, []);

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/shop-owner/notifications");
      if (res.data?.success) setAlerts(res.data.data?.alerts || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    try {
      localStorage.setItem("ruchi_shop_sound_alerts", String(next));
    } catch {}
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Notification Center"
        title="Shop Notifications & Alerts"
        subtitle="Pending order alerts, warehouse dispatch updates, low-stock warnings, and settlement updates"
        actions={
          <>
            <button
              type="button"
              onClick={toggleSound}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer border min-h-[40px] ${
                soundOn
                  ? "bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/30"
                  : "bg-white text-[#6B7280] border-[#E5E7EB]"
              }`}
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              {soundOn ? "Sound Alerts ON" : "Sound Alerts OFF"}
            </button>
            <Button variant="secondary" onClick={load} loading={loading}>
              <RefreshCw className="w-4 h-4" /> Refresh
            </Button>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <SkeletonTable rows={5} />
      ) : (
        <Card title={`Active Alerts (${alerts.length})`} bodyClassName="p-0">
          {alerts.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No Active Alerts"
              description="All orders, inventory, warehouse deliveries, and settlements are up to date."
            />
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {alerts.map((a) => (
                <Link
                  key={a.id}
                  href={a.href || "/shop-owner/dashboard"}
                  className="p-4 sm:px-6 flex items-center justify-between gap-3 hover:bg-[#F8F8F8] transition-colors text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        a.severity === "success"
                          ? "bg-[#16A34A]/10 text-[#16A34A]"
                          : a.severity === "info"
                          ? "bg-[#2563EB]/10 text-[#2563EB]"
                          : a.severity === "critical"
                          ? "bg-[#DC2626]/10 text-[#DC2626]"
                          : "bg-[#F59E0B]/10 text-[#B45309]"
                      }`}
                    >
                      {a.severity === "success" ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : a.severity === "info" ? (
                        <Info className="w-4 h-4" />
                      ) : (
                        <AlertTriangle className="w-4 h-4" />
                      )}
                    </div>
                    <span className="font-bold text-[#191919] truncate">{a.title}</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#6B7280] shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
