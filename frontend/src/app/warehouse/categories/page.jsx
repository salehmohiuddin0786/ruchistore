"use client";

import React, { useEffect, useState } from "react";
import { FolderTree, Plus } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { ErrorBanner, EmptyState } from "../../../components/portal/PortalUI";

export default function WarehouseCategoriesPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/warehouse/categories");
      if (res.data?.success) setCategories(res.data.data?.categories || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      setSaving(true);
      await apiClient.post("/warehouse/categories", { name: name.trim() });
      showToast("Category created", "success");
      setName("");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to create category (Manager/Admin required)", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Warehouse Categories</h1>
        <p className="text-xs text-[#6B7280]">Category-level product counts and total physical stock</p>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      <form onSubmit={handleCreate} className="ruchi-glass-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category name (Manager/Admin)"
          className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs font-medium outline-hidden focus:border-[#DC2626]"
        />
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Category
        </button>
      </form>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] animate-pulse" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState icon={FolderTree} title="No Categories" description="Create a category to organize warehouse products." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((c) => (
            <div key={c.id} className="ruchi-glass-card rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[#191919] truncate">{c.name}</h2>
                <span className="px-2 py-0.5 rounded-full bg-[#F8F8F8] border border-[#E5E7EB] text-[10px] font-bold text-[#6B7280]">
                  {c.productCount} SKUs
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#6B7280]">
                <span>{c.activeCount} active</span>
                <span className="font-bold text-[#191919]">{c.totalStock} total units</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
