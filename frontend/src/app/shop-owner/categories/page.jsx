"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Package,
  ArrowRight,
  Search,
  RefreshCw,
  Layers,
  CheckCircle2,
  AlertCircle,
  Eye,
  RotateCcw,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { resolveImageUrl, FALLBACK_PRODUCT_IMAGE } from "../../../utils/imageUrl";
import {
  PageHeader,
  Card,
  EmptyState,
  ErrorBanner,
  SkeletonCard,
  Button,
  StatusBadge,
  Modal,
} from "../../../components/portal/PortalUI";
import { PremiumMetricCard } from "../../../components/shop-owner/ShopOwnerUI";

export default function ShopOwnerCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState("ALL");
  const [sortBy, setSortBy] = useState("count_desc");
  const [detailCategory, setDetailCategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      const [catRes, prodRes] = await Promise.allSettled([
        apiClient.get("/categories"),
        apiClient.get("/shop-owner/products?limit=1000"),
      ]);

      if (catRes.status === "fulfilled" && catRes.value.data?.success) {
        const raw = catRes.value.data.data;
        setCategories(Array.isArray(raw) ? raw : raw?.categories || []);
      } else if (catRes.status === "rejected") {
        setError(catRes.reason?.response?.data?.message || "Failed to load categories");
      }

      if (prodRes.status === "fulfilled" && prodRes.value.data?.success) {
        const list = prodRes.value.data.data?.products || prodRes.value.data.data || [];
        setProducts(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      setError(err?.message || "Failed to load categories");
    } finally {
      setLoading(false);
    }
  };

  const enrichedCategories = useMemo(() => {
    const prodByCat = new Map();
    for (const p of products) {
      const cid = String(p.categoryId || p.category_id || p.category?.id || "");
      if (!cid) continue;
      if (!prodByCat.has(cid)) prodByCat.set(cid, []);
      prodByCat.get(cid).push(p);
    }
    return categories.map((c) => {
      const catProds = prodByCat.get(String(c.id)) || [];
      const isActive = c.is_active ?? c.isActive ?? true;
      return {
        ...c,
        isActive,
        productCount: catProds.length,
        storeProducts: catProds,
      };
    });
  }, [categories, products]);

  const metrics = useMemo(() => {
    const total = enrichedCategories.length;
    const active = enrichedCategories.filter((c) => c.isActive).length;
    const withProducts = enrichedCategories.filter((c) => c.productCount > 0).length;
    const withoutProducts = total - withProducts;
    return { total, active, withProducts, withoutProducts };
  }, [enrichedCategories]);

  const filtered = useMemo(() => {
    const list = enrichedCategories.filter((c) => {
      const q = search.trim().toLowerCase();
      if (q && !c.name?.toLowerCase().includes(q) && !c.slug?.toLowerCase().includes(q)) {
        return false;
      }
      if (filterMode === "WITH_PRODUCTS" && c.productCount === 0) return false;
      if (filterMode === "EMPTY" && c.productCount > 0) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "count_desc") return b.productCount - a.productCount;
      if (sortBy === "count_asc") return a.productCount - b.productCount;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
    return list;
  }, [enrichedCategories, search, filterMode, sortBy]);

  return (
    <div className="space-y-6">
      <PageHeader
        badge={`Departments • ${categories.length} Categories`}
        title="Grocery Categories"
        subtitle="Explore store departments, monitor SKU coverage per category, and jump straight to category products"
        actions={
          <>
            <Button variant="secondary" onClick={loadData} loading={loading}>
              <RefreshCw className="w-4 h-4" /> Refresh
            </Button>
            <Link href="/shop-owner/products">
              <Button variant="primary">
                <Package className="w-4 h-4" /> Manage Products
              </Button>
            </Link>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={loadData} />

      {loading ? (
        <SkeletonCard count={4} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <PremiumMetricCard title="Total Categories" value={metrics.total} subtitle="Platform departments" icon={Layers} tone="charcoal" />
          <PremiumMetricCard title="Active Categories" value={metrics.active} subtitle="Available for listing" icon={CheckCircle2} tone="emerald" />
          <PremiumMetricCard title="With Store Products" value={metrics.withProducts} subtitle="Populated in your shop" icon={Package} tone="blue" />
          <PremiumMetricCard title="Empty Categories" value={metrics.withoutProducts} subtitle="0 products listed yet" icon={AlertCircle} tone="amber" />
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search category name..."
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs"
            />
          </div>

          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value)}
            aria-label="Filter categories"
            className="w-full px-3 py-2 rounded-xl text-xs font-bold"
          >
            <option value="ALL">All Categories</option>
            <option value="WITH_PRODUCTS">With Store Products</option>
            <option value="EMPTY">Without Products</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort categories"
              className="flex-1 px-3 py-2 rounded-xl text-xs font-bold"
            >
              <option value="count_desc">Most Products First</option>
              <option value="count_asc">Fewest Products First</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
            {(search || filterMode !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setFilterMode("ALL");
                }}
                className="p-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-[#DC2626] cursor-pointer"
                title="Reset filters"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Image-Based Category Grid */}
      {loading ? (
        <SkeletonCard count={8} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No categories match your filter"
          description="Try clearing your search or switching the category filter."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((cat) => {
            const imgSrc = resolveImageUrl(cat.image);
            return (
              <div
                key={cat.id}
                className="group bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-[0_4px_20px_-12px_rgba(25,25,25,0.08)] hover:border-[#DC2626]/35 hover:-translate-y-0.5 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[16/9] bg-gradient-to-br from-[#191919] to-[#991B1B] overflow-hidden">
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={cat.name}
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                        className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/30">
                        <Package className="w-12 h-12" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                    <div className="absolute top-3 left-3">
                      <StatusBadge status={cat.isActive ? "ACTIVE" : "INACTIVE"} />
                    </div>
                    <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-white/95 text-[#191919] text-[10px] font-black shadow-xs">
                      {cat.productCount} SKUs
                    </span>
                    <div className="absolute bottom-3 left-3 right-3">
                      <h3 className="text-base font-black text-white truncate drop-shadow-xs">{cat.name}</h3>
                    </div>
                  </div>

                  <div className="p-4">
                    <p className="text-xs text-[#6B7280] line-clamp-2 leading-relaxed">
                      {cat.description || `Browse and manage ${cat.name} items stocked in your Ruchi Store storefront.`}
                    </p>
                  </div>
                </div>

                <div className="px-4 py-3 bg-[#F8F8F8]/70 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setDetailCategory(cat)}
                    className="flex-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> Inspect
                  </Button>
                  <Link href={`/shop-owner/products?category=${cat.id}`} className="flex-1">
                    <Button variant="primary" size="sm" className="w-full">
                      Products <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Category Detail Modal */}
      <Modal
        open={Boolean(detailCategory)}
        onClose={() => setDetailCategory(null)}
        title={detailCategory?.name || "Category Details"}
        subtitle={detailCategory ? `${detailCategory.productCount} store products in this department` : ""}
        maxWidth="max-w-lg"
        footer={
          detailCategory && (
            <Link href={`/shop-owner/products?category=${detailCategory.id}`}>
              <Button variant="primary">
                View in Product Catalogue <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          )
        }
      >
        {detailCategory && (
          <div className="space-y-4 text-xs">
            {detailCategory.storeProducts.length === 0 ? (
              <EmptyState
                icon={Package}
                title="No products in this category yet"
                description="Add products to this category from the Product Catalogue page."
              />
            ) : (
              <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-2xl overflow-hidden">
                {detailCategory.storeProducts.slice(0, 10).map((p) => (
                  <div key={p.id} className="p-3 flex items-center justify-between gap-3 bg-white">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={resolveImageUrl(p.image) || FALLBACK_PRODUCT_IMAGE}
                        alt={p.name}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                        }}
                        className="w-9 h-9 rounded-lg object-contain bg-[#F8F8F8] border border-[#E5E7EB] p-0.5 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-[#191919] truncate">{p.name}</p>
                        <p className="text-[10px] font-mono text-[#6B7280]">{p.sku || `SKU-${p.id}`}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-black text-[#191919]">₹{p.discountPrice ?? p.price}</p>
                      <p className="text-[10px] text-[#6B7280]">{p.stock ?? 0} in stock</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
