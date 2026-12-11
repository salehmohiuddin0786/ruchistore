"use client";

import React, { useState, useEffect } from "react";
import { Settings, Save } from "lucide-react";
import { useToast } from "../../../context/ToastContext";
import { PageHeader, Card, Button } from "../../../components/portal/PortalUI";

export default function ShopOwnerSettingsPage() {
  const { showToast } = useToast();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoAcceptOrders, setAutoAcceptOrders] = useState(false);
  const [notifyLowStock, setNotifyLowStock] = useState(true);

  useEffect(() => {
    try {
      const s = localStorage.getItem("ruchi_shop_sound_alerts");
      const l = localStorage.getItem("ruchi_shop_low_stock_alerts");
      const a = localStorage.getItem("ruchi_shop_auto_confirm");
      if (s !== null) setSoundEnabled(s === "true");
      if (l !== null) setNotifyLowStock(l === "true");
      if (a !== null) setAutoAcceptOrders(a === "true");
    } catch {}
  }, []);

  const handleSave = (e) => {
    e.preventDefault();
    try {
      localStorage.setItem("ruchi_shop_sound_alerts", String(soundEnabled));
      localStorage.setItem("ruchi_shop_low_stock_alerts", String(notifyLowStock));
      localStorage.setItem("ruchi_shop_auto_confirm", String(autoAcceptOrders));
    } catch {}
    showToast("Store preferences saved successfully", "success");
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <PageHeader
        badge="Store Configuration"
        title="Store Preferences"
        subtitle="Configure order alerts, sound chimes, and automatic packing controls"
      />

      <Card title="Notification & Order Controls" subtitle="Changes apply immediately to this browser session">
        <form onSubmit={handleSave} className="space-y-5 text-xs">
          <div className="space-y-4">
            <label className="flex items-center justify-between gap-4 py-3 border-b border-[#E5E7EB] cursor-pointer">
              <div>
                <span className="font-bold text-[#191919] block">Sound Alert for Incoming Orders</span>
                <span className="text-[#6B7280]">Play audio chime when a customer places a new order</span>
              </div>
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#DC2626] rounded cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-4 py-3 border-b border-[#E5E7EB] cursor-pointer">
              <div>
                <span className="font-bold text-[#191919] block">Low Stock Warning Notifications</span>
                <span className="text-[#6B7280]">Receive alert when item stock falls below reorder threshold</span>
              </div>
              <input
                type="checkbox"
                checked={notifyLowStock}
                onChange={(e) => setNotifyLowStock(e.target.checked)}
                className="w-4 h-4 accent-[#DC2626] rounded cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-4 py-3 border-b border-[#E5E7EB] cursor-pointer">
              <div>
                <span className="font-bold text-[#191919] block">Auto-Confirm Placed Orders</span>
                <span className="text-[#6B7280]">Automatically move orders to PACKING when stock is verified</span>
              </div>
              <input
                type="checkbox"
                checked={autoAcceptOrders}
                onChange={(e) => setAutoAcceptOrders(e.target.checked)}
                className="w-4 h-4 accent-[#DC2626] rounded cursor-pointer shrink-0"
              />
            </label>
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full">
            <Save className="w-4 h-4" /> Save Preferences
          </Button>
        </form>
      </Card>
    </div>
  );
}
