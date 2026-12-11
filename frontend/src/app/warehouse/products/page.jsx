"use client";

import React, { useEffect, useState } from "react";
import {
  Package,
  Plus,
  Search,
  Edit3,
  Eye,
  Upload,
  X,
  CheckSquare,
  Square,
  Power,
  RefreshCw,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { resolveImageUrl } from "../../../utils/imageUrl";
import { ErrorBanner, EmptyState } from "../../../components/portal/PortalUI";

const EMPTY_FORM = {
  name: "",
  sku: "",
  barcode: "",
  categoryId: "",
  description: "",
  image: "/placeholder-product.svg",
  unit: "pack",
  unitValue: "",
  buyPrice: "",
  wholesaleSellPrice: "",
  mrp: "",
  gstRate: 5,
  hsnCode: "",
  moq: 1,
  lowStockThreshold: 5,
  openingStock: 0,
  batchNumber: "",
  expiryDate: "",
  isAvailable: true,
  isB2bEnabled: true,
};

export default function WarehouseProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [stockStatus, setStockStatus] = useState("");
  const [sort, setSort] = useState("name_asc");
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [detailData, setDetailData] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const loadCategories = async () => {
    try {
      const res = await apiClient.get("/warehouse/categories");
      if (res.data?.success) setCategories(res.data.data?.categories || []);
    } catch {}
  };

  const loadProducts = async (p = page) => {
    try {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ page: String(p), limit: "20", sort });
      if (search) params.set("search", search);
      if (categoryId) params.set("categoryId", categoryId);
      if (stockStatus) params.set("stockStatus", stockStatus);
      const res = await apiClient.get(`/warehouse/products?${params.toString()}`);
      if (res.data?.success) {
        setProducts(res.data.data?.products || []);
        setPagination(res.data.data?.pagination || { page: 1, totalPages: 1, total: 0 });
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load warehouse products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    loadProducts(page);
  }, [page, categoryId, stockStatus, sort]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id ? String(categories[0].id) : "" });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      name: p.name || "",
      sku: p.sku || "",
      barcode: p.barcode || "",
      categoryId: p.categoryId ? String(p.categoryId) : "",
      description: p.description || "",
      image: p.image || "/placeholder-product.svg",
      unit: p.unit || "pack",
      unitValue: p.unitValue || "",
      buyPrice: String(p.buyPrice ?? ""),
      wholesaleSellPrice: String(p.wholesaleSellPrice ?? ""),
      mrp: String(p.mrp ?? ""),
      gstRate: p.gstRate ?? 5,
      hsnCode: p.hsnCode || "",
      moq: p.moq ?? 1,
      lowStockThreshold: p.lowStockThreshold ?? 5,
      openingStock: 0,
      batchNumber: p.batchNumber || "",
      expiryDate: p.expiryDate || "",
      isAvailable: Boolean(p.isAvailable),
      isB2bEnabled: Boolean(p.isB2bEnabled),
    });
    setModalOpen(true);
  };

  const openDetail = async (id) => {
    try {
      const res = await apiClient.get(`/warehouse/products/${id}`);
      if (res.data?.success) {
        setDetailData(res.data.data);
        setDetailOpen(true);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load product details", "error");
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("image", file);
    try {
      setUploadingImg(true);
      const res = await apiClient.post("/warehouse/products/upload-image", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (res.data?.success) {
        setForm((prev) => ({ ...prev, image: res.data.data.imageUrl }));
        showToast("Product image uploaded", "success");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Image upload failed", "error");
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name || !form.categoryId || !form.mrp) {
      showToast("Name, Category, and MRP are required", "error");
      return;
    }
    try {
      setSaving(true);
      if (editingId) {
        await apiClient.put(`/warehouse/products/${editingId}`, form);
        showToast("Product updated successfully", "success");
      } else {
        await apiClient.post("/warehouse/products", form);
        showToast("Product created successfully", "success");
      }
      setModalOpen(false);
      loadProducts(page);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to save product", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (p) => {
    try {
      await apiClient.patch(`/warehouse/products/${p.id}/status`, { isAvailable: !p.isAvailable });
      showToast(`Product ${!p.isAvailable ? "activated" : "deactivated"}`, "success");
      loadProducts(page);
    } catch (err) {
      showToast(err.response?.data?.message || "Status update failed", "error");
    }
  };

  const handleBulkStatus = async (isAvailable) => {
    if (selectedIds.length === 0) return;
    try {
      await apiClient.post("/warehouse/products/bulk-update", { productIds: selectedIds, isAvailable });
      showToast(`Updated ${selectedIds.length} products`, "success");
      setSelectedIds([]);
      loadProducts(page);
    } catch (err) {
      showToast(err.response?.data?.message || "Bulk update failed (Manager/Admin required)", "error");
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // Live profit preview inside Add/Edit modal
  const sellNum = Number(form.wholesaleSellPrice || form.mrp || 0);
  const buyNum = Number(form.buyPrice || 0);
  const profitUnit = sellNum - buyNum;
  const profitMargin = sellNum > 0 ? (profitUnit / sellNum) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919]">Warehouse Products & Pricing</h1>
          <p className="text-xs text-[#6B7280]">
            Manage SKUs, buy cost vs wholesale sell price, gross profit margin, and stock levels ({pagination.total} total)
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Add Product
        </button>
      </div>

      <ErrorBanner message={error} onRetry={() => loadProducts(page)} />

      {/* Search & Filter Bar */}
      <div className="ruchi-glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadProducts(1);
          }}
          className="lg:col-span-2 flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, SKU, barcode..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs font-medium outline-hidden focus:border-[#DC2626]"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-[#191919] text-white text-xs font-bold cursor-pointer"
          >
            Go
          </button>
        </form>

        <select
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs font-semibold"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={stockStatus}
          onChange={(e) => {
            setStockStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs font-semibold"
        >
          <option value="">All Stock States</option>
          <option value="in_stock">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs font-semibold"
        >
          <option value="name_asc">Name (A-Z)</option>
          <option value="stock_asc">Stock (Low-High)</option>
          <option value="stock_desc">Stock (High-Low)</option>
          <option value="margin_desc">Margin (High-Low)</option>
          <option value="price_asc">Wholesale Price (Low-High)</option>
        </select>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-[#191919] text-white rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-bold">{selectedIds.length} products selected</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkStatus(true)}
              className="px-3 py-1.5 rounded-lg bg-[#16A34A] text-white font-bold cursor-pointer"
            >
              Activate Selected
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatus(false)}
              className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white font-bold cursor-pointer"
            >
              Deactivate Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 rounded-lg bg-white/10 text-white font-bold cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Product Table */}
      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-[#6B7280] flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" /> Loading products...
          </div>
        ) : products.length === 0 ? (
          <EmptyState icon={Package} title="No Products Found" description="Try adjusting filters or add a new warehouse product." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="p-3 w-8" />
                  <th className="p-3">Product / SKU</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Buy Cost</th>
                  <th className="p-3">Wholesale Sell</th>
                  <th className="p-3">Profit / Margin</th>
                  <th className="p-3">Available / Phys</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8F8F8]/70">
                    <td className="p-3">
                      <button type="button" onClick={() => toggleSelect(p.id)} className="text-[#6B7280] cursor-pointer">
                        {selectedIds.includes(p.id) ? (
                          <CheckSquare className="w-4 h-4 text-[#DC2626]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2.5 min-w-[200px]">
                        <img
                          src={resolveImageUrl(p.image)}
                          alt={p.name}
                          className="w-10 h-10 rounded-xl object-cover bg-[#F8F8F8] border border-[#E5E7EB] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-[#191919] truncate max-w-[220px]">{p.name}</p>
                          <p className="text-[11px] font-mono text-[#6B7280]">
                            {p.sku || `ID #${p.id}`} • {p.unitValue || p.unit}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 text-[#6B7280] whitespace-nowrap">{p.categoryName}</td>
                    <td className="p-3 font-semibold text-[#191919] whitespace-nowrap">₹{p.buyPrice.toFixed(2)}</td>
                    <td className="p-3 font-black text-[#191919] whitespace-nowrap">
                      ₹{p.wholesaleSellPrice.toFixed(2)}
                      <span className="block text-[10px] font-normal text-[#6B7280]">MRP ₹{p.mrp.toFixed(2)}</span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className={`font-black ${p.grossProfitPerUnit >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                        ₹{p.grossProfitPerUnit.toFixed(2)} ({p.grossProfitMargin.toFixed(1)}%)
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                          p.availableQty <= 0
                            ? "bg-[#DC2626]/10 text-[#DC2626]"
                            : p.availableQty <= p.lowStockThreshold
                            ? "bg-[#F59E0B]/15 text-[#B45309]"
                            : "bg-[#16A34A]/10 text-[#16A34A]"
                        }`}
                      >
                        {p.availableQty} avail
                      </span>
                      <span className="block text-[10px] text-[#6B7280] mt-0.5">{p.physicalQty} phys</span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          p.isAvailable ? "bg-[#16A34A]/10 text-[#16A34A]" : "bg-[#E5E7EB] text-[#6B7280]"
                        }`}
                      >
                        {p.isAvailable ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetail(p.id)}
                          title="View Details & History"
                          className="p-1.5 rounded-lg bg-[#F8F8F8] hover:bg-[#E5E7EB] text-[#191919] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          title="Edit Product"
                          className="p-1.5 rounded-lg bg-[#F8F8F8] hover:bg-[#E5E7EB] text-[#2563EB] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(p)}
                          title="Toggle Active Status"
                          className="p-1.5 rounded-lg bg-[#F8F8F8] hover:bg-[#E5E7EB] text-[#DC2626] cursor-pointer"
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#6B7280] font-semibold">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] font-bold disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] font-bold disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#191919]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#191919]/20 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="bg-gradient-to-r from-[#191919] to-[#DC2626] text-white px-5 sm:px-6 py-4 flex items-center justify-between sticky top-0 z-10">
              <div>
                <h2 className="text-base font-black text-white">
                  {editingId ? "Edit Warehouse Product" : "Add New Warehouse Product"}
                </h2>
                <p className="text-[11px] text-white/75">Enter SKU, pricing, margin, and stock details</p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 sm:p-6 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#6B7280] mb-1">Product Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#6B7280] mb-1">SKU (Unique)</label>
                  <input
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                    placeholder="e.g. RUCHI-RICE-5KG"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#6B7280] mb-1">Barcode</label>
                  <input
                    value={form.barcode}
                    onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#6B7280] mb-1">Category *</label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-semibold"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-[#6B7280] mb-1">Unit</label>
                    <input
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#6B7280] mb-1">Pack Size</label>
                    <input
                      value={form.unitValue}
                      onChange={(e) => setForm({ ...form, unitValue: e.target.value })}
                      placeholder="1 kg / 500 ml"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]"
                    />
                  </div>
                </div>
              </div>

              {/* Pricing & Profit Calculation */}
              <div className="p-4 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-black uppercase text-[#191919]">Pricing & Margin</span>
                  <span className={`font-black ${profitUnit >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                    Gross Profit: ₹{profitUnit.toFixed(2)}/unit ({profitMargin.toFixed(1)}% margin)
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-[#6B7280] mb-1">Buy Cost (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.buyPrice}
                      onChange={(e) => setForm({ ...form, buyPrice: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#6B7280] mb-1">Wholesale Sell (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.wholesaleSellPrice}
                      onChange={(e) => setForm({ ...form, wholesaleSellPrice: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#6B7280] mb-1">MRP (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.mrp}
                      onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#6B7280] mb-1">GST %</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="28"
                      value={form.gstRate}
                      onChange={(e) => setForm({ ...form, gstRate: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB]"
                    />
                  </div>
                </div>
              </div>

              {/* Stock & Batch */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-[#6B7280] mb-1">MOQ</label>
                  <input
                    type="number"
                    min="1"
                    value={form.moq}
                    onChange={(e) => setForm({ ...form, moq: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#6B7280] mb-1">Min Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={form.lowStockThreshold}
                    onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]"
                  />
                </div>
                {!editingId && (
                  <div>
                    <label className="block font-bold text-[#6B7280] mb-1">Opening Stock</label>
                    <input
                      type="number"
                      min="0"
                      value={form.openingStock}
                      onChange={(e) => setForm({ ...form, openingStock: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-bold text-[#6B7280] mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={form.expiryDate || ""}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]"
                  />
                </div>
              </div>

              {/* Image Upload */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-2xl border border-[#E5E7EB]">
                <img
                  src={resolveImageUrl(form.image)}
                  alt="Preview"
                  className="w-16 h-16 rounded-xl object-cover bg-[#F8F8F8] border border-[#E5E7EB] shrink-0"
                />
                <div className="flex-1 space-y-2">
                  <input
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                    placeholder="Image URL (/uploads/products/...)"
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#191919] text-white font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> {uploadingImg ? "Uploading..." : "Upload Image"}
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving..." : editingId ? "Update Product" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Detail & History Modal */}
      {detailOpen && detailData && (
        <div className="fixed inset-0 z-50 bg-[#191919]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#191919]/15 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h2 className="text-base font-black text-[#191919]">{detailData.product?.name}</h2>
              <button type="button" onClick={() => setDetailOpen(false)} className="p-1.5 text-[#6B7280] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              <p className="font-bold text-[#6B7280]">Recent Stock Movements</p>
              {(detailData.movements || []).length === 0 ? (
                <p className="text-[#6B7280]">No stock movements recorded.</p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-xl">
                  {detailData.movements.map((m) => (
                    <div key={m.id} className="p-2.5 flex justify-between gap-2">
                      <span>{m.movement_type} • {m.reason || "-"}</span>
                      <span className="font-black">{m.quantity_delta >= 0 ? `+${m.quantity_delta}` : m.quantity_delta}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
