"use client";

import React, { useState, useEffect } from "react";
import { Layers, Plus, Package } from "lucide-react";
import apiClient from "../../../api/apiClient";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/categories");
      if (res.data?.success) {
        const raw = res.data.data;
        setCategories(Array.isArray(raw) ? raw : (raw?.categories || []));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919] tracking-tight">Grocery Departments</h1>
        <p className="text-xs text-[#6B7280]">All quick-commerce grocery categories available on Ruchi Store</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {categories.map((c) => (
          <div
            key={c.id}
            className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl p-5 flex items-center gap-3.5"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#DA2627]/10 border border-[#DA2627]/30 text-[#DA2627] flex items-center justify-center shrink-0">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-[#191919] line-clamp-1">{c.name}</h3>
              <span className="text-[11px] text-[#6B7280] font-mono">/{c.slug}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
