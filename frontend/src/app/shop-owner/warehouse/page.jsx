"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  ShoppingCart,
  Package,
  Truck,
  Store,
  Trash2,
  Plus,
  Minus,
  CheckCircle2,
  X,
  ArrowRight,
  SlidersHorizontal,
  History,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { resolveImageUrl, FALLBACK_PRODUCT_IMAGE } from "../../../utils/imageUrl";
import { EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function ShopOwnerWarehouseShoppingPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState({ items: [], summary: null });
  const [shopInfo, setShopInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Filters & Sorting
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState("name_asc");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  // Interactive Modals / Drawers
  const [detailProduct, setDetailProduct] = useState(null);
  const [detailQty, setDetailQty] = useState(1);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState("DELIVERY");
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [notes, setNotes] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const loadProducts = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (categoryId) params.set("categoryId", categoryId);
      if (inStockOnly) params.set("inStockOnly", "true");
      if (sortBy) params.set("sort", sortBy);
      if (minPrice) params.set("minPrice", minPrice);
      if (maxPrice) params.set("maxPrice", maxPrice);

      const res = await apiClient.get(`/wholesale/products?${params.toString()}`);
      if (res.data?.success) {
        setProducts(res.data.data?.products || []);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to load warehouse catalogue");
    } finally {
      setLoading(false);
    }
  };

  const loadCartAndShop = async () => {
    try {
      const [cartRes, catRes, shopRes] = await Promise.all([
        apiClient.get("/wholesale/cart"),
        apiClient.get("/categories").catch(() => null),
        apiClient.get("/shop-owner/shop").catch(() => null),
      ]);
      if (cartRes.data?.success) setCart(cartRes.data.data || { items: [], summary: null });
      if (catRes?.data?.success) {
        const raw = catRes.data.data;
        setCategories(Array.isArray(raw) ? raw : raw?.categories || []);
      }
      if (shopRes?.data?.success) {
        setShopInfo(shopRes.data.data?.shop || shopRes.data.data);
      }
    } catch {}
  };

  useEffect(() => {
    loadCartAndShop();
  }, []);

  useEffect(() => {
    loadProducts();
  }, [categoryId, inStockOnly, sortBy]);

  const handleAddToCart = async (product, qty = null) => {
    const quantity = Number(qty || product.moq || 1);
    try {
      const res = await apiClient.post("/wholesale/cart/items", {
        productId: product.id,
        quantity,
      });
      if (res.data?.success) {
        showToast(`Added ${quantity} × ${product.name} to wholesale cart`, "success");
        const cartRes = await apiClient.get("/wholesale/cart");
        if (cartRes.data?.success) setCart(cartRes.data.data);
        setDetailProduct(null);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Could not add item to cart", "error");
    }
  };

  const handleUpdateCartQty = async (item, nextQty) => {
    try {
      const res = await apiClient.patch(`/wholesale/cart/items/${item.id}`, { quantity: nextQty });
      if (res.data?.success) {
        const cartRes = await apiClient.get("/wholesale/cart");
        if (cartRes.data?.success) setCart(cartRes.data.data);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Could not update quantity", "error");
    }
  };

  const handleRemoveCartItem = async (itemId) => {
    try {
      await apiClient.delete(`/wholesale/cart/items/${itemId}`);
      const cartRes = await apiClient.get("/wholesale/cart");
      if (cartRes.data?.success) setCart(cartRes.data.data);
    } catch {
      showToast("Failed to remove item", "error");
    }
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    if (!cart.items || cart.items.length === 0) return;
    try {
      setSubmittingOrder(true);
      const res = await apiClient.post("/purchase-orders", {
        deliveryMode,
        paymentMethod,
        orderType: "B2B_WHOLESALE",
        notes,
      });
      if (res.data?.success) {
        showToast(res.data.message || "Wholesale order placed successfully!", "success");
        setCart({ items: [], summary: null });
        setCheckoutOpen(false);
        setCartOpen(false);
        setNotes("");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Checkout failed", "error");
    } finally {
      setSubmittingOrder(false);
    }
  };

  const cartCount = (cart.items || []).length;
  const shippingFee = deliveryMode === "DELIVERY" ? 150 : 0;
  const grandTotal = (cart.summary?.totalAmount || 0) + (cartCount > 0 ? shippingFee : 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10px] font-black uppercase tracking-wider mb-1">
            Ruchi Central Warehouse • Wholesale Shopping
          </span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Warehouse Wholesale Catalogue</h1>
          <p className="text-xs text-slate-600">
            Browse Ruchi Store wholesale products, compare bulk pricing, and place stock orders for your shop.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/shop-owner/purchase-orders"
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <History className="w-4 h-4" /> Order History
          </Link>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            Cart ({cartCount})
          </button>
        </div>
      </div>

      <ErrorBanner message={errorMsg} onRetry={loadProducts} />

      {/* Search & Filter Bar */}
      <div className="ruchi-glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
        <div className="lg:col-span-2 relative flex gap-1.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadProducts()}
              placeholder="Search name, SKU, description..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F8F8F8] border border-slate-200 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={loadProducts}
            className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
          >
            Go
          </button>
        </div>

        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-slate-200 text-xs font-semibold"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min ₹"
            className="w-1/2 px-2.5 py-2 rounded-xl bg-[#F8F8F8] border border-slate-200 text-xs"
          />
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ₹"
            className="w-1/2 px-2.5 py-2 rounded-xl bg-[#F8F8F8] border border-slate-200 text-xs"
          />
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-slate-200 text-xs font-semibold"
        >
          <option value="name_asc">Sort: Name (A-Z)</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>

        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="rounded border-slate-300 text-red-600 focus:ring-red-500"
          />
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
          In Stock Only
        </label>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-72 rounded-3xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="ruchi-glass-card rounded-2xl">
          <EmptyState
            icon={Package}
            title="No wholesale products available"
            description="Try clearing filters or ask Ruchi Store Admin to enable wholesale pricing for products."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {products.map((p) => {
            const imgSrc = resolveImageUrl(p.image, p.category?.image);
            const inStock = p.warehouse_available_qty > 0;
            return (
              <div
                key={p.id}
                className="ruchi-glass-card rounded-2xl hover:border-red-200 p-4 flex flex-col justify-between gap-3 transition-all shadow-2xs"
              >
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDetailProduct(p);
                      setDetailQty(p.moq || 1);
                    }}
                    className="w-full aspect-square rounded-2xl bg-[#F8F8F8] overflow-hidden relative block cursor-pointer"
                  >
                    <img
                      src={imgSrc}
                      alt={p.name}
                      onError={(e) => {
                        if (!e.currentTarget.src.endsWith(FALLBACK_PRODUCT_IMAGE)) {
                          e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                        }
                      }}
                      className="w-full h-full object-contain p-3 hover:scale-105 transition-transform"
                    />
                    <span
                      className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-black ${
                        inStock ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"
                      }`}
                    >
                      {inStock ? `${p.warehouse_available_qty} in stock` : "Out of stock"}
                    </span>
                  </button>

                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      {p.category?.name || "Wholesale"} • {p.sku || `SKU-${p.id}`}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setDetailProduct(p);
                        setDetailQty(p.moq || 1);
                      }}
                      className="text-left text-sm font-extrabold text-slate-900 hover:text-red-600 line-clamp-2 mt-0.5 cursor-pointer"
                    >
                      {p.name}
                    </button>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Pack: {p.unit_value || 1} {p.unit || "pack"} • MOQ: {p.moq}
                    </p>
                    {p.description && (
                      <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">{p.description}</p>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-lg font-black text-red-600">
                        ₹{p.effective_unit_price ?? p.base_wholesale_price}
                      </span>
                      <span className="text-[11px] text-slate-500"> / {p.unit || "unit"}</span>
                    </div>
                    {p.tiers?.length > 0 && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        Bulk slabs
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDetailProduct(p);
                        setDetailQty(p.moq || 1);
                      }}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddToCart(p, p.moq || 1)}
                      className="flex-1 py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Add to Cart
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Details Modal */}
      {detailProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2">
            <div className="bg-[#F8F8F8] p-6 flex items-center justify-center">
              <img
                src={resolveImageUrl(detailProduct.image, detailProduct.category?.image)}
                alt={detailProduct.name}
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith(FALLBACK_PRODUCT_IMAGE)) {
                    e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                  }
                }}
                className="max-h-72 object-contain"
              />
            </div>

            <div className="p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase text-red-600">
                      {detailProduct.category?.name || "Wholesale"} • {detailProduct.sku || `SKU-${detailProduct.id}`}
                    </span>
                    <h2 className="text-lg font-black text-slate-900 mt-0.5">{detailProduct.name}</h2>
                  </div>
                  <button type="button" onClick={() => setDetailProduct(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <p className="text-xs text-slate-600">
                  {detailProduct.description || "Central warehouse wholesale supply item."}
                </p>

                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-black text-red-600">
                    ₹{detailProduct.effective_unit_price ?? detailProduct.base_wholesale_price}
                  </span>
                  <span className="text-xs text-slate-500">
                    / {detailProduct.unit_value || 1} {detailProduct.unit || "pack"}
                  </span>
                </div>

                <div className="text-xs space-y-1 bg-[#F8F8F8] p-3 rounded-2xl border border-slate-200/70">
                  <p>Available Stock: <strong>{detailProduct.warehouse_available_qty} units</strong></p>
                  <p>Minimum Order Quantity (MOQ): <strong>{detailProduct.moq} units</strong></p>
                  {detailProduct.tiers?.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-1.5">
                      {detailProduct.tiers.map((t) => (
                        <span key={t.id} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                          {t.min_qty}+ @ ₹{t.unit_price}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Select Quantity</span>
                  <div className="inline-flex items-center border border-slate-200 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Math.max(detailProduct.moq || 1, Number(q) - 1))}
                      className="p-2 hover:bg-slate-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={detailProduct.moq || 1}
                      value={detailQty}
                      onChange={(e) => setDetailQty(e.target.value)}
                      className="w-16 text-center text-xs font-bold outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Number(q) + 1)}
                      className="p-2 hover:bg-slate-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleAddToCart(detailProduct, detailQty)}
                  className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Add {detailQty} to Wholesale Cart
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Wholesale Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="max-w-md w-full bg-white h-full flex flex-col justify-between p-6 overflow-y-auto shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-red-600" />
                  {checkoutOpen ? "Wholesale Checkout" : `Wholesale Cart (${cartCount})`}
                </h2>
                <button type="button" onClick={() => { setCartOpen(false); setCheckoutOpen(false); }} className="p-1 text-slate-400 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {cartCount === 0 ? (
                <EmptyState icon={ShoppingCart} title="Your wholesale cart is empty" description="Browse the warehouse catalogue to add wholesale items." />
              ) : !checkoutOpen ? (
                <div className="space-y-3">
                  {cart.items.map((item) => (
                    <div key={item.id} className="p-3 rounded-2xl bg-[#F8F8F8] border border-slate-200/80 flex items-center justify-between gap-3">
                      <img
                        src={resolveImageUrl(item.product?.image, item.product?.category?.image)}
                        alt={item.product?.name || "Item"}
                        className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{item.product?.name}</p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(item, Math.max(1, item.quantity - 1))}
                            className="p-1 rounded bg-white border border-slate-200 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold px-1">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(item, item.quantity + 1)}
                            className="p-1 rounded bg-white border border-slate-200 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <button type="button" onClick={() => handleRemoveCartItem(item.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <form id="wholesale-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[#F8F8F8] border border-slate-200 space-y-1">
                    <p className="text-[10px] font-black uppercase text-slate-400">Registered Shop</p>
                    <p className="font-bold text-slate-900">{shopInfo?.name || "Your Registered Shop"}</p>
                    <p className="text-slate-600">{shopInfo?.address || "Verified merchant address"} {shopInfo?.pincode ? `• ${shopInfo.pincode}` : ""}</p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-700">Fulfilment Method</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeliveryMode("DELIVERY")}
                        className={`p-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                          deliveryMode === "DELIVERY" ? "border-red-600 bg-red-50 text-red-700" : "border-slate-200"
                        }`}
                      >
                        <Truck className="w-3.5 h-3.5" /> Ruchi Delivery (₹150)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeliveryMode("WAREHOUSE_PICKUP")}
                        className={`p-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                          deliveryMode === "WAREHOUSE_PICKUP" ? "border-red-600 bg-red-50 text-red-700" : "border-slate-200"
                        }`}
                      >
                        <Store className="w-3.5 h-3.5" /> Warehouse Pickup (Free)
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-700">Payment Method</p>
                    <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold">
                      <option value="COD">Pay on Delivery / Pickup (COD)</option>
                      <option value="CREDIT">Approved B2B Credit Terms</option>
                    </select>
                  </div>

                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional delivery or packing instructions..."
                    rows={2}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </form>
              )}
            </div>

            {cartCount > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                {cart.summary && (
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>₹{cart.summary.subtotal.toFixed(2)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>GST / Tax</span><span>₹{cart.summary.taxAmount.toFixed(2)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>Delivery / Pickup</span><span>₹{shippingFee.toFixed(2)}</span></div>
                    <div className="flex justify-between text-sm font-black text-slate-900 pt-1 border-t border-slate-100">
                      <span>Grand Total</span><span>₹{grandTotal.toFixed(2)}</span>
                    </div>
                  </div>
                )}

                {!checkoutOpen ? (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setCartOpen(false)} className="px-4 py-3 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">
                      Continue Shopping
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutOpen(true)}
                      className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      Proceed to Checkout <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setCheckoutOpen(false)} className="px-4 py-3 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">
                      Back to Cart
                    </button>
                    <button
                      type="submit"
                      form="wholesale-checkout-form"
                      disabled={submittingOrder}
                      className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {submittingOrder ? "Placing Order..." : "Place Wholesale Order"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
