"use client";

import React, { useState, useEffect } from "react";
import { ListChecks, Settings, Save } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge } from "../../../components/portal/PortalUI";

export default function WarehouseTasksAndSettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [wh, setWh] = useState({ name: "", address: "", city: "", pincode: "" });
  const isManager = ["WAREHOUSE_MANAGER", "ADMIN"].includes(user?.role);

  const loadData = async () => {
    try {
      const [taskRes, dashRes] = await Promise.all([
        apiClient.get("/warehouse/tasks"),
        apiClient.get("/warehouse/dashboard"),
      ]);
      setTasks(taskRes.data?.data?.tasks || []);
      if (dashRes.data?.data?.warehouse) {
        const w = dashRes.data.data.warehouse;
        setWh({ name: w.name || "", address: w.address || "", city: w.city || "", pincode: w.pincode || "" });
      }
    } catch {
      showToast("Failed to load tasks & settings", "error");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.patch("/warehouse/settings", wh);
      if (res.data?.success) showToast("Central warehouse settings saved", "success");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to save settings", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Staff Tasks &amp; Central Warehouse Settings</h1>
        <p className="text-xs text-slate-600">Operational tasks for the single Ruchi Store Central Warehouse.</p>
      </div>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <ListChecks className="w-4 h-4 text-[#DC2626]" />
          <h2 className="text-sm font-black text-slate-900">Warehouse Tasks</h2>
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {tasks.length === 0 ? (
            <div className="p-8 text-center text-slate-500">No active warehouse tasks assigned.</div>
          ) : (
            tasks.map((t) => (
              <div key={t.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900">{t.task_type} {t.reference_id ? `• Ref #${t.reference_id}` : ""}</p>
                  <p className="text-slate-500">{t.notes || "Standard fulfilment task"}</p>
                </div>
                <StatusBadge status={t.status} />
              </div>
            ))
          )}
        </div>
      </div>

      {isManager && (
        <form onSubmit={handleSaveSettings} className="ruchi-glass-card rounded-2xl p-6 space-y-4 max-w-2xl">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#DC2626]" />
            <h2 className="text-sm font-black text-slate-900">Central Warehouse Details</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input value={wh.name} onChange={(e) => setWh({ ...wh, name: e.target.value })} placeholder="Warehouse Name" className="px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25" />
            <input value={wh.city} onChange={(e) => setWh({ ...wh, city: e.target.value })} placeholder="City" className="px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25" />
            <input value={wh.address} onChange={(e) => setWh({ ...wh, address: e.target.value })} placeholder="Address" className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25" />
            <input value={wh.pincode} onChange={(e) => setWh({ ...wh, pincode: e.target.value })} placeholder="Pincode" className="px-3 py-2.5 rounded-xl bg-slate-50 border border-[#191919]/25" />
          </div>
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Save className="w-3.5 h-3.5" /> Save Settings
          </button>
        </form>
      )}
    </div>
  );
}
