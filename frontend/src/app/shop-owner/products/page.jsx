"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import {
  Package,
  Plus,
  Search,
  Edit2,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  Download,
  Upload,
  RefreshCw,
  LayoutGrid,
  List,
  Eye,
  AlertTriangle,
  ExternalLink,
  RotateCcw,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { resolveImageUrl, FALLBACK_PRODUCT_IMAGE } from "../../../utils/imageUrl";
import {
  parseProductsCatalogueFile,
  exportToExcel,
  exportToCsv,
} from "../../../utils/spreadsheetParser";
import {
  PageHeader,
  Card,
  Button,
  StatusBadge,
  EmptyState,
  ErrorBanner,
  SkeletonCard,
  SkeletonTable,
  Pagination,
  Modal,
} from "../../../components/portal/PortalUI";
import { PremiumMetricCard } from "../../../components/shop-owner/ShopOwnerUI";

const EMPTY_FORM = {
  name: "",
  sku: "",
  categoryId: "",
  price: "",
  discountPrice: "",
  unit: "kg",
  unitValue: "1",
  stock: "50",
  image: "",
  description: "",
  isAvailable: true,
};

export default function ShopOwnerProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters & View
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [stockFilter, setStockFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("name_asc");
  const [viewMode, setViewMode] = useState("grid");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  // Add/Edit Product Modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [savingProduct, setSavingProduct] = useState(false);

  // Details Modal
  const [detailProduct, setDetailProduct] = useState(null);

  // Bulk Import State
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkFile, setBulkFile] = useState(null);
  const [parsedProducts, setParsedProducts] = useState([]);
  const [uploadingBulk, setUploadingBulk] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get("q");
      if (q) setSearch(q);
      const cat = new URLSearchParams(window.location.search).get("category");
      if (cat) setCategoryFilter(cat);
    } catch {}
    loadProductsAndCategories();
  }, []);

  const loadProductsAndCategories = async () => {
    try {
      setLoading(true);
      setError("");
      const [prodRes, catRes] = await Promise.allSettled([
        apiClient.get("/shop-owner/products?limit=1000"),
        apiClient.get("/categories"),
      ]);

      if (prodRes.status === "fulfilled" && prodRes.value.data?.success) {
        const list = prodRes.value.data.data?.products || prodRes.value.data.data || [];
        setProducts(Array.isArray(list) ? list : []);
      } else if (prodRes.status === "rejected") {
        setError(prodRes.reason?.response?.data?.message || "Failed to load products");
      }

      if (catRes.status === "fulfilled" && catRes.value.data?.success) {
        const raw = catRes.value.data.data;
        setCategories(Array.isArray(raw) ? raw : raw?.categories || []);
      }
    } catch (err) {
      setError(err?.message || "Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingProduct(null);
    setFormData({
      ...EMPTY_FORM,
      categoryId: categories[0]?.id ? String(categories[0].id) : "",
    });
    setImageFile(null);
    setImagePreview("");
    setFormModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingProduct(p);
    setFormData({
      name: p.name || "",
      sku: p.sku || "",
      categoryId: String(p.categoryId || p.category_id || p.category?.id || ""),
      price: p.price !== undefined ? String(p.price) : "",
      discountPrice: p.discountPrice ?? p.discount_price ? String(p.discountPrice ?? p.discount_price) : "",
      unit: p.unit || "pack",
      unitValue: String(p.unitValue ?? p.unit_value ?? "1"),
      stock: String(p.stock ?? p.stock_quantity ?? 0),
      image: p.image || "",
      description: p.description || "",
      isAvailable: p.isAvailable ?? p.is_available ?? true,
    });
    setImageFile(null);
    setImagePreview(resolveImageUrl(p.image) || "");
    setFormModalOpen(true);
  };

  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.price || !formData.categoryId) {
      showToast("Please provide product name, category, and selling price", "error");
      return;
    }

    try {
      setSavingProduct(true);
      const data = new FormData();
      data.append("name", formData.name.trim());
      if (formData.sku.trim()) data.append("sku", formData.sku.trim());
      data.append("categoryId", formData.categoryId);
      data.append("price", parseFloat(formData.price));
      if (formData.discountPrice) {
        data.append("discountPrice", parseFloat(formData.discountPrice));
      }
      data.append("unit", formData.unit);
      data.append("unitValue", parseFloat(formData.unitValue) || 1);
      data.append("stock", parseInt(formData.stock, 10) || 0);
      data.append("description", formData.description || "");
      data.append("isAvailable", formData.isAvailable);

      if (imageFile) {
        data.append("image", imageFile);
      } else if (formData.image) {
        data.append("image", formData.image);
      }

      const res = editingProduct
        ? await apiClient.put(`/shop-owner/products/${editingProduct.id}`, data, {
            headers: { "Content-Type": "multipart/form-data" },
          })
        : await apiClient.post("/shop-owner/products", data, {
            headers: { "Content-Type": "multipart/form-data" },
          });

      if (res.data?.success) {
        showToast(
          editingProduct ? "Product updated successfully!" : "Product added to your store catalogue!",
          "success"
        );
        setFormModalOpen(false);
        setEditingProduct(null);
        setFormData(EMPTY_FORM);
        setImageFile(null);
        setImagePreview("");
        loadProductsAndCategories();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to save product", "error");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleStock = async (productId, currentStatus) => {
    try {
      await apiClient.put(`/shop-owner/products/${productId}`, {
        isAvailable: !currentStatus,
      });
      showToast("Product availability updated", "success");
      loadProductsAndCategories();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update status", "error");
    }
  };

  const downloadSampleTemplate = () => {
    const templateData = [
      ["Name", "Category", "Price", "Discount Price", "Stock", "Unit", "Unit Value", "Description", "Image URL"],
      ["Fresh Organic Tomatoes", "Vegetables", 45, 38, 100, "kg", "1", "Farm fresh red tomatoes", "https://images.unsplash.com/photo-1546470427-e26264be0b11?w=500"],
      ["Shimla Apples", "Fruits", 140, 120, 60, "kg", "1", "Crisp mountain apples", "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=500"],
      ["Amul Taaza Milk", "Dairy", 30, 29, 80, "pack", "500ml", "Pasteurized toned milk", "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=500"],
    ];

    try {
      exportToExcel("ruchi_store_products_catalogue_template.xlsx", "Catalogue Template", templateData);
      showToast("Excel (.xlsx) sample catalogue template downloaded!", "success");
    } catch {
      const csvStr = templateData.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
      exportToCsv("ruchi_store_products_catalogue_template.csv", csvStr);
      showToast("CSV sample catalogue template downloaded!", "info");
    }
  };

  const downloadProductDetails = () => {
    if (!products || products.length === 0) {
      showToast("No products found to export", "error");
      return;
    }
    const headers = ["Name", "Category", "Price", "Discount Price", "Stock", "Unit", "Unit Value", "Description", "Image URL", "SKU"];
    const rows = [headers];
    products.forEach((p) => {
      rows.push([
        p.name || "",
        p.category?.name || p.category || "Grocery",
        p.price || 0,
        p.discount_price || p.discountPrice || "",
        p.stock_quantity ?? p.stock ?? 0,
        p.unit || "pack",
        p.unit_value || p.unitValue || "1",
        p.description || "",
        p.image || "",
        p.sku || "",
      ]);
    });

    try {
      exportToExcel(`store_catalogue_${new Date().toISOString().slice(0, 10)}.xlsx`, "Catalogue", rows);
      showToast(`Exported ${products.length} products to Excel (.xlsx)!`, "success");
    } catch {
      const csvStr = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
      exportToCsv(`store_catalogue_${new Date().toISOString().slice(0, 10)}.csv`, csvStr);
      showToast(`Exported ${products.length} products to CSV!`, "success");
    }
  };

  const handleBulkFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkFile(file);
    try {
      setUploadingBulk(true);
      const parsed = await parseProductsCatalogueFile(file);
      if (!parsed || parsed.length === 0) {
        showToast("No valid products detected. Verify your column headers.", "error");
        setParsedProducts([]);
      } else {
        setParsedProducts(parsed);
        showToast(`Parsed ${parsed.length} products from ${file.name}!`, "success");
      }
    } catch (err) {
      showToast(err.message || "Failed to read Excel / CSV file", "error");
      setParsedProducts([]);
    } finally {
      setUploadingBulk(false);
    }
  };

  const handleApplyBulkImport = async () => {
    if (parsedProducts.length === 0) {
      showToast("No valid products found to import", "error");
      return;
    }
    try {
      setUploadingBulk(true);
      const res = await apiClient.post("/shop-owner/products/bulk-import", {
        products: parsedProducts,
      });
      if (res.data?.success) {
        showToast(res.data.message || `Imported ${parsedProducts.length} products!`, "success");
        setShowBulkModal(false);
        setBulkFile(null);
        setParsedProducts([]);
        loadProductsAndCategories();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to import products", "error");
    } finally {
      setUploadingBulk(false);
    }
  };

  const metrics = useMemo(() => {
    const total = products.length;
    const active = products.filter((p) => p.isAvailable ?? p.is_available ?? true).length;
    const inactive = total - active;
    const outOfStock = products.filter((p) => Number(p.stock ?? p.stock_quantity ?? 0) <= 0).length;
    const lowStock = products.filter((p) => {
      const q = Number(p.stock ?? p.stock_quantity ?? 0);
      return q > 0 && q <= Number(p.threshold ?? p.low_stock_threshold ?? 10);
    }).length;
    return { total, active, inactive, lowStock, outOfStock };
  }, [products]);

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      const q = search.trim().toLowerCase();
      if (q) {
        const hay = `${p.name || ""} ${p.sku || ""} ${p.category?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (categoryFilter !== "ALL") {
        const cid = String(p.categoryId || p.category_id || p.category?.id || "");
        if (cid !== categoryFilter) return false;
      }
      const isAvail = p.isAvailable ?? p.is_available ?? true;
      if (statusFilter === "ACTIVE" && !isAvail) return false;
      if (statusFilter === "INACTIVE" && isAvail) return false;

      const qty = Number(p.stock ?? p.stock_quantity ?? 0);
      const thresh = Number(p.threshold ?? p.low_stock_threshold ?? 10);
      if (stockFilter === "OUT_OF_STOCK" && qty > 0) return false;
      if (stockFilter === "LOW_STOCK" && (qty <= 0 || qty > thresh)) return false;
      if (stockFilter === "HEALTHY" && qty <= thresh) return false;
      return true;
    });

    list.sort((a, b) => {
      const pa = Number(a.discountPrice ?? a.discount_price ?? a.price ?? 0);
      const pb = Number(b.discountPrice ?? b.discount_price ?? b.price ?? 0);
      const sa = Number(a.stock ?? a.stock_quantity ?? 0);
      const sb = Number(b.stock ?? b.stock_quantity ?? 0);
      if (sortBy === "price_asc") return pa - pb;
      if (sortBy === "price_desc") return pb - pa;
      if (sortBy === "stock_asc") return sa - sb;
      if (sortBy === "stock_desc") return sb - sa;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
    return list;
  }, [products, search, categoryFilter, statusFilter, stockFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("ALL");
    setStatusFilter("ALL");
    setStockFilter("ALL");
    setSortBy("name_asc");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge={`Store Catalogue • ${products.length} SKUs`}
        title="Product Catalogue"
        subtitle="Manage your store's retail items, pricing, images, stock availability, and bulk imports"
        actions={
          <>
            <Button variant="secondary" onClick={downloadProductDetails}>
              <Download className="w-4 h-4 text-[#16A34A]" /> Export
            </Button>
            <Button variant="secondary" onClick={downloadSampleTemplate}>
              <Download className="w-4 h-4" /> Template
            </Button>
            <Button variant="secondary" onClick={() => setShowBulkModal(true)}>
              <FileSpreadsheet className="w-4 h-4 text-[#DC2626]" /> Import Excel
            </Button>
            <Button variant="primary" onClick={openAddModal}>
              <Plus className="w-4 h-4" /> Add New Product
            </Button>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={loadProductsAndCategories} />

      {/* 5 Summary Metric Cards */}
      {loading ? (
        <SkeletonCard count={4} />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <PremiumMetricCard title="Total Products" value={metrics.total} subtitle="All store SKUs" icon={Package} tone="charcoal" />
          <PremiumMetricCard title="Active Products" value={metrics.active} subtitle="Visible to customers" icon={CheckCircle2} tone="emerald" />
          <PremiumMetricCard title="Inactive" value={metrics.inactive} subtitle="Hidden / paused" icon={XCircle} tone="amber" />
          <PremiumMetricCard title="Low Stock" value={metrics.lowStock} subtitle="Needs restocking" icon={AlertTriangle} tone="amber" />
          <PremiumMetricCard title="Out of Stock" value={metrics.outOfStock} subtitle="0 units left" icon={AlertTriangle} tone="red" />
        </div>
      )}

      {/* Filter & Sort Toolbar */}
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search product name or SKU..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="w-full px-3 py-2 rounded-xl text-xs font-bold"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by active status"
            className="w-full px-3 py-2 rounded-xl text-xs font-bold"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>

          <select
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by stock status"
            className="w-full px-3 py-2 rounded-xl text-xs font-bold"
          >
            <option value="ALL">All Stock Levels</option>
            <option value="HEALTHY">Healthy Stock</option>
            <option value="LOW_STOCK">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
              className="flex-1 px-3 py-2 rounded-xl text-xs font-bold"
            >
              <option value="name_asc">Name (A–Z)</option>
              <option value="price_asc">Price: Low → High</option>
              <option value="price_desc">Price: High → Low</option>
              <option value="stock_asc">Stock: Low → High</option>
              <option value="stock_desc">Stock: High → Low</option>
            </select>

            <div className="flex items-center bg-[#F8F8F8] border border-[#E5E7EB] rounded-xl p-0.5 shrink-0">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-lg cursor-pointer ${viewMode === "grid" ? "bg-[#DC2626] text-white" : "text-[#6B7280]"}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Table view"
                onClick={() => setViewMode("table")}
                className={`p-1.5 rounded-lg cursor-pointer ${viewMode === "table" ? "bg-[#DC2626] text-white" : "text-[#6B7280]"}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {(search || categoryFilter !== "ALL" || statusFilter !== "ALL" || stockFilter !== "ALL") && (
          <div className="pt-3 mt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
            <span className="text-[#6B7280] font-medium">
              Showing <strong className="text-[#191919]">{filtered.length}</strong> of {products.length} products
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="text-[#DC2626] font-bold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear All Filters
            </button>
          </div>
        )}
      </Card>

      {/* Product Display */}
      {loading ? (
        <SkeletonTable rows={6} />
      ) : paged.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products match your filters"
          description="Add a new product, upload an Excel catalogue, or clear your active filters."
          action={
            <Button variant="primary" onClick={openAddModal}>
              <Plus className="w-4 h-4" /> Add New Product
            </Button>
          }
        />
      ) : viewMode === "grid" ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {paged.map((p) => {
              const mrp = Number(p.price || 0);
              const sell = Number(p.discountPrice ?? p.discount_price ?? mrp);
              const hasDisc = sell > 0 && sell < mrp;
              const discPct = hasDisc ? Math.round(((mrp - sell) / mrp) * 100) : 0;
              const qty = Number(p.stock ?? p.stock_quantity ?? 0);
              const isAvail = p.isAvailable ?? p.is_available ?? true;
              const imgSrc = resolveImageUrl(p.image, p.category?.image) || FALLBACK_PRODUCT_IMAGE;

              return (
                <div
                  key={p.id}
                  className="group bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-[0_4px_20px_-12px_rgba(25,25,25,0.08)] hover:border-[#DC2626]/35 hover:-translate-y-0.5 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-square bg-[#F8F8F8] overflow-hidden border-b border-[#E5E7EB]/70">
                      <img
                        src={imgSrc}
                        alt={p.name || "Product"}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                        }}
                        className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-300"
                      />
                      {discPct > 0 && (
                        <span className="absolute top-3 left-3 px-2 py-0.5 rounded-lg bg-[#DC2626] text-white text-[10px] font-black shadow-xs">
                          {discPct}% OFF
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleStock(p.id, isAvail)}
                        className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border cursor-pointer ${
                          isAvail
                            ? "bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/30"
                            : "bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30"
                        }`}
                      >
                        {isAvail ? "Active" : "Inactive"}
                      </button>
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                        <span className="truncate">{p.category?.name || "Grocery"}</span>
                        <span className="font-mono shrink-0">{p.sku || `SKU-${p.id}`}</span>
                      </div>

                      <h3 className="text-sm font-black text-[#191919] line-clamp-2 leading-snug">
                        {p.name}
                      </h3>

                      <div className="flex items-baseline justify-between gap-2 pt-1">
                        <div>
                          <span className="text-base font-black text-[#191919] tabular-nums">
                            ₹{sell.toLocaleString("en-IN")}
                          </span>
                          {hasDisc && (
                            <span className="text-xs text-[#6B7280] line-through ml-1.5">
                              ₹{mrp.toLocaleString("en-IN")}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-xs font-black px-2 py-0.5 rounded-lg ${
                            qty <= 0
                              ? "bg-[#DC2626]/10 text-[#DC2626]"
                              : qty <= 10
                              ? "bg-[#F59E0B]/15 text-[#B45309]"
                              : "bg-[#16A34A]/10 text-[#16A34A]"
                          }`}
                        >
                          {qty} {p.unit || "units"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-3 bg-[#F8F8F8]/70 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setDetailProduct(p)} className="flex-1">
                      <Eye className="w-3.5 h-3.5" /> Details
                    </Button>
                    <Button variant="dark" size="sm" onClick={() => openEditModal(p)} className="flex-1">
                      <Edit2 className="w-3.5 h-3.5" /> Edit
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
          <Pagination page={page} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
        </>
      ) : (
        <Card bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Pricing</th>
                  <th className="py-3.5 px-4">Stock</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {paged.map((p) => {
                  const mrp = Number(p.price || 0);
                  const sell = Number(p.discountPrice ?? p.discount_price ?? mrp);
                  const qty = Number(p.stock ?? p.stock_quantity ?? 0);
                  const isAvail = p.isAvailable ?? p.is_available ?? true;
                  return (
                    <tr key={p.id} className="hover:bg-[#F8F8F8] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveImageUrl(p.image, p.category?.image) || FALLBACK_PRODUCT_IMAGE}
                            alt={p.name || "Product"}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                            }}
                            className="w-10 h-10 rounded-xl object-contain bg-[#F8F8F8] border border-[#E5E7EB] p-1 shrink-0"
                          />
                          <div>
                            <p className="font-bold text-[#191919]">{p.name}</p>
                            <p className="text-[11px] font-mono text-[#6B7280]">
                              {p.sku || `SKU-${p.id}`} • {p.unitValue || 1} {p.unit || "pack"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#191919]">{p.category?.name || "Grocery"}</td>
                      <td className="py-3 px-4">
                        <span className="font-black text-[#191919]">₹{sell}</span>
                        {sell < mrp && <span className="text-[10px] text-[#6B7280] line-through ml-1.5">₹{mrp}</span>}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">{qty} units</td>
                      <td className="py-3 px-4">
                        <button type="button" onClick={() => handleToggleStock(p.id, isAvail)} className="cursor-pointer">
                          <StatusBadge status={isAvail ? "ACTIVE" : "INACTIVE"} />
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setDetailProduct(p)}
                          className="text-[#191919] font-bold hover:underline cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="text-[#DC2626] font-bold hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <Pagination page={page} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
          </div>
        </Card>
      )}

      {/* Add / Edit Product Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingProduct ? `Edit Product — ${editingProduct.name}` : "Add New Product"}
        subtitle="Organize basic info, imagery, category, pricing, and inventory"
        maxWidth="max-w-2xl"
      >
        <form id="product-form" onSubmit={handleSaveProduct} className="space-y-5 text-xs">
          {/* 1. Basic Information */}
          <div className="p-4 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-3">
            <p className="text-[10px] font-black uppercase tracking-wider text-[#DC2626]">1. Basic Information</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Product Name *</label>
                <input
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Fresh Farm Tomatoes"
                  className="w-full px-3 py-2 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">SKU (optional)</label>
                <input
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  placeholder="e.g., RUCHI-TOM-1KG"
                  className="w-full px-3 py-2 rounded-xl font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">Description</label>
              <textarea
                rows={2}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Short product description for shoppers..."
                className="w-full px-3 py-2 rounded-xl"
              />
            </div>
          </div>

          {/* 2. Product Images */}
          <div className="p-4 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-3">
            <p className="text-[10px] font-black uppercase tracking-wider text-[#DC2626]">2. Product Image</p>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <img
                src={imagePreview || resolveImageUrl(formData.image) || FALLBACK_PRODUCT_IMAGE}
                alt="Preview"
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                }}
                className="w-20 h-20 rounded-2xl object-contain bg-white border border-[#E5E7EB] p-1 shrink-0"
              />
              <div className="flex-1 w-full space-y-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="w-full text-xs"
                />
                <input
                  value={formData.image}
                  onChange={(e) => {
                    setFormData({ ...formData, image: e.target.value });
                    setImagePreview(e.target.value);
                  }}
                  placeholder="Or paste image URL..."
                  className="w-full px-3 py-2 rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* 3. Category & Pricing & Inventory */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-[#DC2626]">3. Category &amp; Unit</p>
              <div>
                <label className="block font-bold mb-1">Category *</label>
                <select
                  required
                  value={formData.categoryId}
                  onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl"
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">Unit Value</label>
                  <input
                    value={formData.unitValue}
                    onChange={(e) => setFormData({ ...formData, unitValue: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Unit</label>
                  <select
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl"
                  >
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="L">L</option>
                    <option value="ml">ml</option>
                    <option value="pack">pack</option>
                    <option value="piece">piece</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-[#DC2626]">4. Pricing &amp; Inventory</p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">MRP (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Sale Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.discountPrice}
                    onChange={(e) => setFormData({ ...formData, discountPrice: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 items-center">
                <div>
                  <label className="block font-bold mb-1">Stock Qty</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl font-bold"
                  />
                </div>
                <label className="flex items-center gap-2 pt-4 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isAvailable}
                    onChange={(e) => setFormData({ ...formData, isAvailable: e.target.checked })}
                    className="w-4 h-4 accent-[#DC2626]"
                  />
                  Active on Store
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setFormModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingProduct}>
              {editingProduct ? "Save Changes" : "Create Product"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Product Details Modal */}
      <Modal
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title={detailProduct?.name || "Product Details"}
        subtitle={detailProduct ? `${detailProduct.sku || `SKU-${detailProduct.id}`} • ${detailProduct.category?.name || "Grocery"}` : ""}
        maxWidth="max-w-lg"
        footer={
          detailProduct && (
            <>
              <Link href={`/product/${detailProduct.id}`} target="_blank">
                <Button variant="secondary">
                  <ExternalLink className="w-3.5 h-3.5" /> Storefront
                </Button>
              </Link>
              <Button
                variant="primary"
                onClick={() => {
                  const p = detailProduct;
                  setDetailProduct(null);
                  openEditModal(p);
                }}
              >
                <Edit2 className="w-3.5 h-3.5" /> Edit Product
              </Button>
            </>
          )
        }
      >
        {detailProduct && (
          <div className="space-y-4 text-xs">
            <div className="aspect-video w-full rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] flex items-center justify-center overflow-hidden">
              <img
                src={resolveImageUrl(detailProduct.image, detailProduct.category?.image) || FALLBACK_PRODUCT_IMAGE}
                alt={detailProduct.name}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                }}
                className="w-full h-full object-contain p-4"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
                <span className="text-[10px] font-bold uppercase text-[#6B7280]">Selling Price</span>
                <p className="text-lg font-black text-[#191919] mt-0.5">
                  ₹{Number(detailProduct.discountPrice ?? detailProduct.discount_price ?? detailProduct.price ?? 0).toLocaleString("en-IN")}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
                <span className="text-[10px] font-bold uppercase text-[#6B7280]">Current Stock</span>
                <p className="text-lg font-black text-[#191919] mt-0.5">
                  {detailProduct.stock ?? detailProduct.stock_quantity ?? 0} {detailProduct.unit || "units"}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
              <span className="font-bold text-[#6B7280]">Storefront Availability</span>
              <StatusBadge status={(detailProduct.isAvailable ?? detailProduct.is_available ?? true) ? "ACTIVE" : "INACTIVE"} />
            </div>

            {detailProduct.description && (
              <div className="p-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
                <span className="text-[10px] font-bold uppercase text-[#6B7280] block mb-1">Description</span>
                <p className="text-[#191919] leading-relaxed">{detailProduct.description}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Bulk Excel Import Modal */}
      <Modal
        open={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        title="Bulk Import Products (Excel / CSV)"
        subtitle="Upload an .xlsx or .csv file to create or update store products"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowBulkModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleApplyBulkImport}
              loading={uploadingBulk}
              disabled={parsedProducts.length === 0}
            >
              <Upload className="w-4 h-4" /> Import {parsedProducts.length} Products
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleBulkFileChange}
            className="w-full p-3 rounded-xl border border-dashed border-[#DC2626]/40 bg-[#F8F8F8]"
          />
          {bulkFile && (
            <p className="font-bold text-[#191919]">
              File: {bulkFile.name} • {parsedProducts.length} valid rows ready
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
