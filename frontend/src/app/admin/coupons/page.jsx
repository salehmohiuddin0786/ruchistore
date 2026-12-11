"use client";

import React, { useState, useEffect } from "react";
import { Tag, Plus, Trash2 } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";

export default function AdminCouponsPage() {
  const { showToast } = useToast();
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  const [formData, setFormData] = useState({
    code: "",
    discountType: "PERCENTAGE",
    discountValue: "20",
    minOrderAmount: "299",
    maxDiscountAmount: "100",
    description: "",
  });

  useEffect(() => {
    loadCoupons();
  }, []);

  const loadCoupons = async () => {
    try {
      setLoading(true);
      let res;
      try {
        res = await apiClient.get("/admin/coupons");
      } catch (e) {
        res = await apiClient.get("/coupons");
      }

      if (res?.data?.success) {
        const raw = res.data.data;
        const list = Array.isArray(raw)
          ? raw
          : raw?.coupons || res.data.coupons || [];
        setCoupons(Array.isArray(list) ? list : []);
      } else {
        setCoupons([]);
      }
    } catch (err) {
      console.error("Failed to load coupons", err);
      setCoupons([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        code: formData.code.toUpperCase().trim(),
        discountValue: parseFloat(formData.discountValue),
        minOrderAmount: parseFloat(formData.minOrderAmount) || 0,
        maxDiscountAmount: formData.maxDiscountAmount ? parseFloat(formData.maxDiscountAmount) : null,
      };

      let res;
      try {
        res = await apiClient.post("/admin/coupons", payload);
      } catch (err) {
        res = await apiClient.post("/coupons", payload);
      }

      if (res?.data?.success) {
        showToast("Global coupon created!", "success");
        setShowAddModal(false);
        setFormData({
          code: "",
          discountType: "PERCENTAGE",
          discountValue: "20",
          minOrderAmount: "299",
          maxDiscountAmount: "100",
          description: "",
        });
        loadCoupons();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to create coupon", "error");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this coupon?")) return;
    try {
      try {
        await apiClient.delete(`/admin/coupons/${id}`);
      } catch (err) {
        await apiClient.delete(`/coupons/${id}`);
      }
      showToast("Coupon deleted", "info");
      loadCoupons();
    } catch (err) {
      showToast("Failed to delete", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919] tracking-tight">Global Offers & Coupons</h1>
          <p className="text-xs text-[#6B7280]">Platform-wide discount promo codes for quick-commerce users</p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#DA2627] hover:bg-[#B91C1C] text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Coupon
        </button>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#191919]/60 backdrop-blur-xs">
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl p-5 sm:p-6 w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 text-xs text-[#191919]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h2 className="text-sm font-bold text-[#191919]">Create Global Coupon</h2>
              <button onClick={() => setShowAddModal(false)} className="text-[#6B7280]">✕</button>
            </div>

            <form onSubmit={handleCreateCoupon} className="space-y-3">
              <div>
                <label className="font-bold text-[#191919] block mb-1">Coupon Code *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MONSOON30"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-mono uppercase text-[#191919] outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#191919] block mb-1">Discount Type</label>
                  <select
                    value={formData.discountType}
                    onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-[#191919] outline-hidden"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Flat Rupee (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#191919] block mb-1">Discount Value *</label>
                  <input
                    type="number"
                    required
                    value={formData.discountValue}
                    onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-[#191919] outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#191919] block mb-1">Min Order Amount (₹)</label>
                  <input
                    type="number"
                    value={formData.minOrderAmount}
                    onChange={(e) => setFormData({ ...formData, minOrderAmount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-[#191919] outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#191919] block mb-1">Max Discount (₹)</label>
                  <input
                    type="number"
                    value={formData.maxDiscountAmount}
                    onChange={(e) => setFormData({ ...formData, maxDiscountAmount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-[#191919] outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-[#191919] block mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Offer banner text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-[#191919] outline-hidden"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-[#6B7280] hover:text-[#191919]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#DA2627] text-white font-bold hover:bg-[#B91C1C]"
                >
                  Save Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-3xl bg-[#FFFFFF] border border-[#E5E7EB] animate-pulse" />
          ))}
        </div>
      ) : !Array.isArray(coupons) || coupons.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl p-12 text-center text-[#6B7280] space-y-2">
          <Tag className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-[#191919]">No Coupons Configured</h3>
          <p className="text-xs text-[#6B7280]">Create promotional discount codes for your customers.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(Array.isArray(coupons) ? coupons : []).map((coupon) => {
            const discountType = coupon.discount_type || coupon.discountType || "PERCENTAGE";
            const discountValue = coupon.discount_value !== undefined ? coupon.discount_value : coupon.discountValue;
            const minOrder = coupon.min_order_amount !== undefined ? coupon.min_order_amount : coupon.minOrderAmount || 0;
            const maxDiscount = coupon.max_discount_amount !== undefined ? coupon.max_discount_amount : coupon.maxDiscountAmount;

            return (
              <div
                key={coupon.id}
                className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl p-5 space-y-3 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-black text-[#DA2627] bg-[#DA2627]/10 border border-[#DA2627]/30 px-3 py-1 rounded-xl text-xs">
                      {coupon.code}
                    </span>
                    <button
                      onClick={() => handleDelete(coupon.id)}
                      className="p-1 text-[#6B7280] hover:text-[#DA2627] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="text-sm font-bold text-[#191919] pt-2">
                    {discountType === "PERCENTAGE"
                      ? `${discountValue}% OFF`
                      : `₹${discountValue} FLAT OFF`}
                  </h3>
                  <p className="text-xs text-[#6B7280] mt-1">
                    {coupon.description || `Min order ₹${minOrder}`}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#E5E7EB] text-[11px] text-[#6B7280]">
                  Min: ₹{minOrder} • Max Discount: ₹{maxDiscount || "None"}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
