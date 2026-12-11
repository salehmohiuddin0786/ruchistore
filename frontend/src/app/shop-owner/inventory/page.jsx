"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import {
  Layers,
  Search,
  Plus,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Download,
  Upload,
  RefreshCw,
  Edit2,
  Package,
  Truck,
  Eye,
  Clock,
  RotateCcw,
  Warehouse,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { resolveImageUrl, FALLBACK_PRODUCT_IMAGE } from "../../../utils/imageUrl";
import {
  parseInventoryStockFile,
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
  MiniBarChart,
} from "../../../components/portal/PortalUI";
import {
  PremiumMetricCard,
  InventoryHealthMeter,
  TransferMiniTimeline,
} from "../../../components/shop-owner/ShopOwnerUI";

export default function ShopOwnerInventoryPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [sourceBalances, setSourceBalances] = useState({});
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [stockFilter, setStockFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("name_asc");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  // Actions
  const [adjustingId, setAdjustingId] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [editStockValue, setEditStockValue] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [detailItem, setDetailItem] = useState(null);

  // Bulk Stock Upload
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkFile, setBulkFile] = useState(null);
  const [parsedRows, setParsedRows] = useState([]);
  const [uploadingBulk, setUploadingBulk] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadInventory();
  }, []);

  const loadInventory = async () => {
    try {
      setLoading(true);
      setError("");
      const [invRes, sourceRes, trRes] = await Promise.allSettled([
        apiClient.get("/shop-owner/inventory"),
        apiClient.get("/inventory/shop"),
        apiClient.get("/stock-transfers"),
      ]);

      if (invRes.status === "fulfilled" && invRes.value.data?.success) {
        setProducts(invRes.value.data.data?.inventory || []);
      } else if (invRes.status === "rejected") {
        setError(invRes.reason?.response?.data?.message || "Failed to load store inventory");
      }

      if (sourceRes.status === "fulfilled" && sourceRes.value.data?.success) {
        const map = {};
        for (const bal of sourceRes.value.data.data?.all || []) {
          const keys = [bal.product_id];
          const skuKey = bal.product?.sku ? `sku:${String(bal.product.sku).toLowerCase()}` : null;
          if (skuKey) keys.push(skuKey);
          for (const key of keys) {
            if (!map[key]) {
              map[key] = { SHOP_OWNED: 0, RUCHI_SUPPLIED: 0, reserved: 0, damaged: 0 };
            }
            map[key][bal.stock_source] =
              (map[key][bal.stock_source] || 0) + Number(bal.available_qty || 0);
            map[key].reserved += Number(bal.reserved_qty || 0);
            map[key].damaged += Number(bal.damaged_qty || 0);
          }
        }
        setSourceBalances(map);
      }

      if (trRes.status === "fulfilled" && trRes.value.data?.success) {
        setTransfers(trRes.value.data.data?.transfers || []);
      }

      setLastUpdated(new Date());
    } catch (err) {
      setError(err?.message || "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  };

  const getSourceBalance = (product) =>
    sourceBalances[product?.id] ||
    (product?.sku ? sourceBalances[`sku:${String(product.sku).toLowerCase()}`] : null);

  // Compute incoming warehouse units per product (ONLY for pending/in-transit transfers, NOT delivered)
  const incomingByProduct = useMemo(() => {
    const map = {};
    for (const tr of transfers) {
      if (!["PENDING", "APPROVED", "DISPATCHED", "IN_TRANSIT", "ARRIVED"].includes(tr.status)) {
        continue;
      }
      for (const it of tr.items || []) {
        const qty = Number(it.dispatched_qty || it.approved_qty || it.requested_qty || 0);
        if (it.product_id) map[it.product_id] = (map[it.product_id] || 0) + qty;
        if (it.sku) {
          const k = `sku:${String(it.sku).toLowerCase()}`;
          map[k] = (map[k] || 0) + qty;
        }
      }
    }
    return map;
  }, [transfers]);

  const getIncomingQty = (product) =>
    incomingByProduct[product?.id] ||
    (product?.sku ? incomingByProduct[`sku:${String(product.sku).toLowerCase()}`] : 0) ||
    0;

  const handleQuickAdjust = async (productId, delta) => {
    try {
      setAdjustingId(productId);
      const res = await apiClient.post("/shop-owner/inventory/update-stock", {
        productId,
        quantityDelta: delta,
        reason: "Shop quick restock",
      });
      if (res.data?.success) {
        showToast(`Stock updated (+${delta} units)`, "success");
        loadInventory();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update stock", "error");
    } finally {
      setAdjustingId(null);
    }
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setEditStockValue(item.stock?.toString() || "0");
    setEditImageUrl(item.image || "");
  };

  const handleSaveItemEdit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      setSavingEdit(true);
      const newStock = parseInt(editStockValue, 10);
      const res = await apiClient.put(`/shop-owner/inventory/${editingItem.id}`, {
        newStock: isNaN(newStock) ? editingItem.stock : newStock,
        image: editImageUrl.trim() || undefined,
        reason: "Manual item adjustment",
      });
      if (res.data?.success) {
        showToast("Stock and details updated successfully!", "success");
        setEditingItem(null);
        loadInventory();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update item", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const downloadSampleTemplate = () => {
    let templateRows = [["Item Name", "Stock Quantity", "Category", "Price", "SKU"]];
    if (products.length > 0) {
      products.forEach((p) => {
        templateRows.push([p.name || "", p.stock || 50, p.category?.name || p.category || "Grocery", p.price || 50, p.sku || ""]);
      });
    } else {
      templateRows.push(["Fresh Organic Tomatoes", 100, "Vegetables", 45, "SKU-TOM-100"]);
    }
    try {
      exportToExcel("ruchi_store_inventory_stock_template.xlsx", "Stock Template", templateRows);
      showToast("Excel (.xlsx) stock template downloaded!", "success");
    } catch {
      const csvStr = templateRows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
      exportToCsv("ruchi_store_inventory_stock_template.csv", csvStr);
      showToast("CSV stock template downloaded!", "info");
    }
  };

  const downloadCurrentStockDetails = () => {
    if (!products || products.length === 0) {
      showToast("No products in inventory to download", "error");
      return;
    }
    const headers = ["Item Name", "Stock Quantity", "Category", "Price", "Status", "SKU"];
    const rows = [headers];
    products.forEach((p) => {
      const status = p.stock <= 0 ? "Out of Stock" : p.stock <= (p.threshold || 10) ? "Low Stock" : "In Stock";
      rows.push([p.name || "", p.stock || 0, p.category?.name || p.category || "Grocery", p.price || 0, status, p.sku || ""]);
    });
    try {
      exportToExcel(`store_inventory_stock_${new Date().toISOString().slice(0, 10)}.xlsx`, "Stock", rows);
      showToast(`Exported ${products.length} inventory items to Excel (.xlsx)!`, "success");
    } catch {
      const csvStr = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
      exportToCsv(`store_inventory_stock_${new Date().toISOString().slice(0, 10)}.csv`, csvStr);
      showToast(`Exported ${products.length} inventory items to CSV!`, "success");
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkFile(file);
    try {
      setUploadingBulk(true);
      const parsed = await parseInventoryStockFile(file);
      if (!parsed || parsed.length === 0) {
        showToast("No valid inventory rows found in file", "error");
        setParsedRows([]);
      } else {
        setParsedRows(parsed);
        showToast(`Parsed ${parsed.length} items from ${file.name}!`, "success");
      }
    } catch (err) {
      showToast(err.message || "Failed to parse inventory file", "error");
      setParsedRows([]);
    } finally {
      setUploadingBulk(false);
    }
  };

  const handleApplyBulkUpload = async () => {
    if (parsedRows.length === 0) return;
    try {
      setUploadingBulk(true);
      const res = await apiClient.post("/shop-owner/inventory/bulk-update", { items: parsedRows });
      if (res.data?.success) {
        showToast(res.data.message || "Successfully updated stock for all items!", "success");
        setShowBulkModal(false);
        setBulkFile(null);
        setParsedRows([]);
        loadInventory();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to upload stock file", "error");
    } finally {
      setUploadingBulk(false);
    }
  };

  const categoriesList = useMemo(() => {
    const names = new Set();
    products.forEach((p) => {
      if (p.category?.name) names.add(p.category.name);
    });
    return Array.from(names).sort();
  }, [products]);

  const metrics = useMemo(() => {
    const total = products.length;
    const totalAvail = products.reduce((s, p) => s + Number(p.available ?? p.stock ?? 0), 0);
    const outOfStock = products.filter((p) => Number(p.stock ?? 0) <= 0).length;
    const lowStock = products.filter((p) => {
      const q = Number(p.stock ?? 0);
      return q > 0 && q <= Number(p.threshold ?? 10);
    }).length;
    const healthy = Math.max(0, total - outOfStock - lowStock);
    const totalReserved = products.reduce((s, p) => {
      const sb = getSourceBalance(p);
      return s + Number(p.reserved ?? sb?.reserved ?? 0);
    }, 0);
    const incomingUnits = transfers
      .filter((t) => ["PENDING", "APPROVED", "DISPATCHED", "IN_TRANSIT", "ARRIVED"].includes(t.status))
      .reduce(
        (sum, t) =>
          sum +
          (t.items || []).reduce((s, i) => s + Number(i.dispatched_qty || i.approved_qty || i.requested_qty || 0), 0),
        0
      );
    return { total, totalAvail, healthy, lowStock, outOfStock, totalReserved, incomingUnits };
  }, [products, transfers, sourceBalances]);

  const categoryChartData = useMemo(() => {
    const byCat = {};
    products.forEach((p) => {
      const name = p.category?.name || "Grocery";
      byCat[name] = (byCat[name] || 0) + Number(p.available ?? p.stock ?? 0);
    });
    return Object.entries(byCat)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value]) => ({ label, value }));
  }, [products]);

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      const matchesSearch =
        !search.trim() ||
        p.name?.toLowerCase().includes(search.toLowerCase()) ||
        p.sku?.toLowerCase().includes(search.toLowerCase()) ||
        p.category?.name?.toLowerCase().includes(search.toLowerCase());
      if (!matchesSearch) return false;

      if (categoryFilter !== "ALL" && (p.category?.name || "Grocery") !== categoryFilter) {
        return false;
      }

      const qty = Number(p.stock ?? 0);
      const thresh = Number(p.threshold ?? 10);
      if (stockFilter === "OUT_OF_STOCK" && qty > 0) return false;
      if (stockFilter === "LOW_STOCK" && (qty <= 0 || qty > thresh)) return false;
      if (stockFilter === "HEALTHY" && qty <= thresh) return false;

      if (sourceFilter !== "ALL") {
        const sb = getSourceBalance(p);
        if (sourceFilter === "RUCHI_SUPPLIED" && !(sb?.RUCHI_SUPPLIED > 0)) return false;
        if (sourceFilter === "SHOP_OWNED" && sb && !(sb.SHOP_OWNED > 0 || sb.RUCHI_SUPPLIED === 0)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "stock_asc") return Number(a.stock ?? 0) - Number(b.stock ?? 0);
      if (sortBy === "stock_desc") return Number(b.stock ?? 0) - Number(a.stock ?? 0);
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
    return list;
  }, [products, search, categoryFilter, stockFilter, sourceFilter, sortBy, sourceBalances]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("ALL");
    setStockFilter("ALL");
    setSourceFilter("ALL");
    setSortBy("name_asc");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge={lastUpdated ? `Synced ${lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Inventory Control"}
        title="My Inventory"
        subtitle="Track Shop-Owned & Ruchi-Supplied sellable stock separately from incoming warehouse deliveries"
        actions={
          <>
            <Button variant="secondary" onClick={loadInventory} loading={loading}>
              <RefreshCw className="w-4 h-4" /> Refresh
            </Button>
            <Button variant="secondary" onClick={downloadCurrentStockDetails}>
              <Download className="w-4 h-4 text-[#16A34A]" /> Export Excel
            </Button>
            <Button variant="secondary" onClick={() => setShowBulkModal(true)}>
              <FileSpreadsheet className="w-4 h-4 text-[#DC2626]" /> Bulk Stock
            </Button>
            <Link href="/shop-owner/warehouse">
              <Button variant="primary">
                <Warehouse className="w-4 h-4" /> Request Stock
              </Button>
            </Link>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={loadInventory} />

      {/* 6 Inventory Metrics */}
      {loading ? (
        <SkeletonCard count={4} />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          <PremiumMetricCard title="Total Products" value={metrics.total} subtitle="Active store SKUs" icon={Package} tone="charcoal" />
          <PremiumMetricCard title="Available Stock" value={metrics.totalAvail.toLocaleString("en-IN")} subtitle="Sellable units" icon={Layers} tone="emerald" />
          <PremiumMetricCard title="Low Stock" value={metrics.lowStock} subtitle="At/below threshold" icon={AlertTriangle} tone="amber" />
          <PremiumMetricCard title="Out of Stock" value={metrics.outOfStock} subtitle="0 units available" icon={AlertTriangle} tone="red" />
          <PremiumMetricCard title="Incoming WH" value={metrics.incomingUnits.toLocaleString("en-IN")} subtitle="In transit (not sellable)" icon={Truck} tone="blue" href="/shop-owner/transfers" />
          <PremiumMetricCard title="Reserved Stock" value={metrics.totalReserved} subtitle="Held for orders" icon={Clock} tone="charcoal" />
        </div>
      )}

      {/* Analytics Row */}
      {!loading && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card title="Stock Status Distribution" subtitle="Healthy vs Low Stock vs Out of Stock vs Incoming Warehouse" className="lg:col-span-6">
            <InventoryHealthMeter
              total={metrics.total}
              healthy={metrics.healthy}
              low={metrics.lowStock}
              outOfStock={metrics.outOfStock}
              incomingUnits={metrics.incomingUnits}
            />
          </Card>

          <Card title="Category-Wise Available Units" subtitle="Top categories by sellable stock" className="lg:col-span-6">
            <MiniBarChart data={categoryChartData} height={135} barColor="#DC2626" />
          </Card>
        </div>
      )}

      {/* Filters Toolbar */}
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search product name or SKU..."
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
            {categoriesList.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by stock level"
            className="w-full px-3 py-2 rounded-xl text-xs font-bold"
          >
            <option value="ALL">All Stock Levels</option>
            <option value="HEALTHY">Healthy Stock</option>
            <option value="LOW_STOCK">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by ownership source"
            className="w-full px-3 py-2 rounded-xl text-xs font-bold"
          >
            <option value="ALL">All Ownerships</option>
            <option value="SHOP_OWNED">Shop-Owned</option>
            <option value="RUCHI_SUPPLIED">Ruchi-Supplied</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort inventory"
            className="w-full px-3 py-2 rounded-xl text-xs font-bold"
          >
            <option value="name_asc">Name (A–Z)</option>
            <option value="stock_asc">Stock: Low → High</option>
            <option value="stock_desc">Stock: High → Low</option>
          </select>
        </div>

        {(search || categoryFilter !== "ALL" || stockFilter !== "ALL" || sourceFilter !== "ALL") && (
          <div className="pt-3 mt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
            <span className="text-[#6B7280] font-medium">
              Showing <strong className="text-[#191919]">{filtered.length}</strong> of {products.length} items
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="text-[#DC2626] font-bold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear Filters
            </button>
          </div>
        )}
      </Card>

      {/* Inventory Table (Desktop) & Cards (Mobile) */}
      {loading ? (
        <SkeletonTable rows={6} />
      ) : paged.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No inventory items found"
          description="Clear filters or upload stock to manage your store inventory."
        />
      ) : (
        <Card title={`Inventory Ledger (${filtered.length} SKUs)`} bodyClassName="p-0">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[820px]">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr>
                  <th className="py-3.5 px-4">Product &amp; Ownership</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Available</th>
                  <th className="py-3.5 px-4">Reserved</th>
                  <th className="py-3.5 px-4">Incoming WH</th>
                  <th className="py-3.5 px-4">Damaged</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {paged.map((item) => {
                  const sb = getSourceBalance(item);
                  const incoming = getIncomingQty(item);
                  const qty = Number(item.stock ?? 0);
                  const thresh = Number(item.threshold ?? 10);
                  const statusKey = qty <= 0 ? "OUT_OF_STOCK" : qty <= thresh ? "LOW_STOCK" : "ACTIVE";
                  const statusLabel = qty <= 0 ? "OUT OF STOCK" : qty <= thresh ? "LOW STOCK" : "HEALTHY";

                  return (
                    <tr key={item.id} className="hover:bg-[#F8F8F8] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveImageUrl(item.image, item.category?.image) || FALLBACK_PRODUCT_IMAGE}
                            alt={item.name}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                            }}
                            className="w-10 h-10 rounded-xl object-contain bg-[#F8F8F8] border border-[#E5E7EB] p-1 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-[#191919] truncate max-w-[200px]">{item.name}</p>
                            <p className="text-[10px] font-mono text-[#6B7280]">
                              {item.sku || `SKU-${item.id}`} • Min: {thresh}
                            </p>
                            <div className="flex flex-wrap gap-1 mt-1">
                              <span className="px-1.5 py-0.5 rounded bg-[#F8F8F8] border border-[#E5E7EB] text-[#191919] text-[10px] font-bold">
                                Shop-Owned: {sb?.SHOP_OWNED ?? item.stock ?? 0}
                              </span>
                              {(sb?.RUCHI_SUPPLIED || 0) > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-[#DC2626]/10 text-[#DC2626] border border-[#DC2626]/20 text-[10px] font-bold">
                                  Ruchi-Supplied: {sb.RUCHI_SUPPLIED}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#191919]">{item.category?.name || "Grocery"}</td>
                      <td className="py-3.5 px-4 font-black text-[#191919] tabular-nums">{item.available ?? qty}</td>
                      <td className="py-3.5 px-4 font-bold text-[#6B7280] tabular-nums">{item.reserved ?? sb?.reserved ?? 0}</td>
                      <td className="py-3.5 px-4">
                        {incoming > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#2563EB]/10 text-[#2563EB] text-[10px] font-black">
                            +{incoming} incoming
                          </span>
                        ) : (
                          <span className="text-[#6B7280]">0</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#DC2626] tabular-nums">{sb?.damaged ?? 0}</td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={statusKey === "ACTIVE" ? "ACTIVE" : statusLabel} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={adjustingId === item.id}
                            onClick={() => handleQuickAdjust(item.id, 10)}
                            className="px-2.5 py-1 rounded-lg bg-[#16A34A]/10 hover:bg-[#16A34A] text-[#16A34A] hover:text-white text-[11px] font-black transition cursor-pointer"
                            title="Quick restock +10"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            className="p-1.5 rounded-lg bg-[#F8F8F8] hover:bg-[#E5E7EB] text-[#191919] cursor-pointer"
                            title="Inspect stock details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-lg bg-[#F8F8F8] hover:bg-[#DC2626] text-[#191919] hover:text-white cursor-pointer transition-colors"
                            title="Edit stock"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-[#E5E7EB]">
            {paged.map((item) => {
              const sb = getSourceBalance(item);
              const incoming = getIncomingQty(item);
              const qty = Number(item.stock ?? 0);
              const thresh = Number(item.threshold ?? 10);
              const statusLabel = qty <= 0 ? "OUT_OF_STOCK" : qty <= thresh ? "LOW_STOCK" : "ACTIVE";
              return (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={resolveImageUrl(item.image, item.category?.image) || FALLBACK_PRODUCT_IMAGE}
                        alt={item.name}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                        }}
                        className="w-11 h-11 rounded-xl object-contain bg-[#F8F8F8] border border-[#E5E7EB] p-1 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-black text-[#191919] truncate">{item.name}</p>
                        <p className="text-[10px] font-mono text-[#6B7280]">{item.sku || `SKU-${item.id}`}</p>
                      </div>
                    </div>
                    <StatusBadge status={statusLabel} />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-[#F8F8F8] p-2.5 rounded-xl border border-[#E5E7EB]">
                    <div>
                      <span className="text-[#6B7280] block text-[10px]">Available</span>
                      <strong className="text-[#191919]">{item.available ?? qty}</strong>
                    </div>
                    <div>
                      <span className="text-[#6B7280] block text-[10px]">Incoming</span>
                      <strong className="text-[#2563EB]">{incoming}</strong>
                    </div>
                    <div>
                      <span className="text-[#6B7280] block text-[10px]">Ruchi-Supplied</span>
                      <strong className="text-[#DC2626]">{sb?.RUCHI_SUPPLIED ?? 0}</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setDetailItem(item)} className="flex-1">
                      <Eye className="w-3.5 h-3.5" /> Details
                    </Button>
                    <Button variant="dark" size="sm" onClick={() => openEditModal(item)} className="flex-1">
                      <Edit2 className="w-3.5 h-3.5" /> Edit
                    </Button>
                    <Button
                      variant="success"
                      size="sm"
                      loading={adjustingId === item.id}
                      onClick={() => handleQuickAdjust(item.id, 10)}
                    >
                      +10
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-4 pb-4">
            <Pagination page={page} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
          </div>
        </Card>
      )}

      {/* Warehouse Stock Integration Section */}
      <Card
        title="Warehouse Stock Integration"
        subtitle="Incoming stock transfers — available inventory updates automatically ONLY after verified delivery"
        action={
          <Link href="/shop-owner/transfers">
            <Button variant="secondary" size="sm">View All Transfers →</Button>
          </Link>
        }
      >
        {transfers.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No warehouse stock transfers"
            description="Request wholesale stock from the Central Warehouse to track incoming deliveries here."
          />
        ) : (
          <div className="space-y-3">
            {transfers.slice(0, 5).map((tr) => {
              const st = tr.delivery_status && tr.delivery_status !== "UNASSIGNED" ? tr.delivery_status : tr.status;
              return (
                <div key={tr.id} className="p-4 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-[#191919]">{tr.transfer_number}</span>
                      <span className="text-[#6B7280]">
                        {(tr.items || [])
                          .map((i) => `${i.product_name} (Req: ${i.requested_qty}, Disp: ${i.dispatched_qty || 0}, Recv: ${i.delivered_qty || 0})`)
                          .join(" • ")}
                      </span>
                    </div>
                    <StatusBadge status={st} />
                  </div>
                  <TransferMiniTimeline status={st} />
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Inventory Item Detail Modal */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem?.name || "Inventory Details"}
        subtitle={detailItem ? `${detailItem.sku || `SKU-${detailItem.id}`} • ${detailItem.category?.name || "Grocery"}` : ""}
        footer={
          detailItem && (
            <Button
              variant="primary"
              onClick={() => {
                const it = detailItem;
                setDetailItem(null);
                openEditModal(it);
              }}
            >
              <Edit2 className="w-3.5 h-3.5" /> Adjust Stock
            </Button>
          )
        }
      >
        {detailItem && (() => {
          const sb = getSourceBalance(detailItem);
          const inc = getIncomingQty(detailItem);
          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
                  <span className="text-[10px] font-bold uppercase text-[#6B7280]">Available</span>
                  <p className="text-lg font-black text-[#16A34A] mt-0.5">{detailItem.available ?? detailItem.stock ?? 0}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
                  <span className="text-[10px] font-bold uppercase text-[#6B7280]">Reserved</span>
                  <p className="text-lg font-black text-[#191919] mt-0.5">{detailItem.reserved ?? sb?.reserved ?? 0}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#2563EB]/5 border border-[#2563EB]/20">
                  <span className="text-[10px] font-bold uppercase text-[#2563EB]">Incoming WH</span>
                  <p className="text-lg font-black text-[#2563EB] mt-0.5">{inc}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#DC2626]/5 border border-[#DC2626]/20">
                  <span className="text-[10px] font-bold uppercase text-[#DC2626]">Damaged</span>
                  <p className="text-lg font-black text-[#DC2626] mt-0.5">{sb?.damaged ?? 0}</p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-2">
                <p className="text-[10px] font-black uppercase text-[#6B7280]">Stock Ownership Split</p>
                <div className="flex justify-between">
                  <span className="font-semibold">Shop-Owned Stock</span>
                  <span className="font-black">{sb?.SHOP_OWNED ?? detailItem.stock ?? 0} units</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-[#DC2626]">Ruchi-Supplied Stock</span>
                  <span className="font-black text-[#DC2626]">{sb?.RUCHI_SUPPLIED ?? 0} units</span>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Edit Stock Modal */}
      <Modal
        open={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title={`Adjust Stock — ${editingItem?.name || ""}`}
        subtitle="Update physical stock count or product image URL"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingItem(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-stock-form" variant="primary" loading={savingEdit}>
              Save Stock
            </Button>
          </>
        }
      >
        <form id="edit-stock-form" onSubmit={handleSaveItemEdit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold mb-1">New Stock Quantity *</label>
            <input
              type="number"
              min="0"
              required
              value={editStockValue}
              onChange={(e) => setEditStockValue(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl font-bold"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Image URL (optional)</label>
            <input
              type="text"
              value={editImageUrl}
              onChange={(e) => setEditImageUrl(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl"
            />
          </div>
        </form>
      </Modal>

      {/* Bulk Stock Upload Modal */}
      <Modal
        open={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        title="Bulk Stock Upload (Excel / CSV)"
        subtitle="Update stock quantities across multiple SKUs at once"
        footer={
          <>
            <Button variant="secondary" onClick={downloadSampleTemplate}>
              <Download className="w-3.5 h-3.5" /> Template
            </Button>
            <Button
              variant="primary"
              onClick={handleApplyBulkUpload}
              loading={uploadingBulk}
              disabled={parsedRows.length === 0}
            >
              <Upload className="w-4 h-4" /> Apply {parsedRows.length} Updates
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="w-full p-3 rounded-xl border border-dashed border-[#DC2626]/40 bg-[#F8F8F8]"
          />
          {bulkFile && (
            <p className="font-bold text-[#191919]">
              File: {bulkFile.name} • {parsedRows.length} rows parsed
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
