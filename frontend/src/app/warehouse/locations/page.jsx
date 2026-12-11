"use client";

import React, { useState, useEffect } from "react";
import { MapPin, Plus } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";

export default function WarehouseLocationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [warehouse, setWarehouse] = useState(null);
  const [locations, setLocations] = useState([]);
  const [form, setForm] = useState({ zone: "Z1-DRY", rack: "R1", shelf: "S1", bin: "B3", capacity: "500" });

  const canManage = ["WAREHOUSE_MANAGER", "ADMIN"].includes(user?.role);

  const loadLocations = async () => {
    try {
      const res = await apiClient.get("/warehouse/locations");
      if (res.data?.success) {
        setWarehouse(res.data.data?.warehouse);
        setLocations(res.data.data?.locations || []);
      }
    } catch (err) {
      showToast("Failed to load warehouse locations", "error");
    }
  };

  useEffect(() => {
    loadLocations();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post("/warehouse/locations", {
        ...form,
        capacity: form.capacity ? Number(form.capacity) : null,
      });
      if (res.data?.success) {
        showToast("Storage location created", "success");
        loadLocations();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to create location", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Central Warehouse Locations</h1>
        <p className="text-xs text-slate-600">
          {warehouse ? `${warehouse.name} (${warehouse.code})` : "Single Central Warehouse"} — Internal zones, racks, shelves, and bins.
        </p>
      </div>

      {canManage && (
        <form onSubmit={handleCreate} className="ruchi-glass-card rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Zone</label>
            <input value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs" required />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Rack</label>
            <input value={form.rack} onChange={(e) => setForm({ ...form, rack: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs" required />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Shelf</label>
            <input value={form.shelf} onChange={(e) => setForm({ ...form, shelf: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs" required />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Bin</label>
            <input value={form.bin} onChange={(e) => setForm({ ...form, bin: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs" required />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Capacity</label>
            <input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-[#191919]/25 text-xs" />
          </div>
          <button type="submit" className="py-2.5 px-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Bin
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {locations.map((loc) => (
          <div key={loc.id} className="ruchi-glass-card rounded-2xl p-4 space-y-1">
            <div className="flex items-center gap-2 text-red-700 font-black text-xs">
              <MapPin className="w-3.5 h-3.5" /> {loc.location_code}
            </div>
            <p className="text-[11px] text-slate-600">
              Zone {loc.zone} • Rack {loc.rack} • Shelf {loc.shelf} • Bin {loc.bin}
            </p>
            <p className="text-[10px] text-slate-400">Capacity: {loc.capacity ?? "Unlimited"} units</p>
          </div>
        ))}
      </div>
    </div>
  );
}
