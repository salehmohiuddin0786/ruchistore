"use client";

import React, { useState, useEffect } from "react";
import { Search, ShoppingCart, Package, Truck, Store, Trash2, CheckCircle2 } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";

export default function ShopOwnerWholesalePage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({ items: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [qtyMap, setQtyMap] = useState({});
  const [deliveryMode, setDeliveryMode] = useState("DELIVERY");
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [prodRes, cartRes] = await Promise.all([
        apiClient.get("/wholesale/products"),
        apiClient.get("/wholesale/cart"),
      ]);
      if (prodRes.data?.success) {
        const list = prodRes.data.data?.products || [];
        setProducts(list);
        const initQty = {};
        for (const p of list) {
          initQty[p.id] = p.moq || 1;
        }
        setQtyMap((prev) => ({ ...initQty, ...prev }));
      }
      if (cartRes.data?.success) {
        setCart(cartRes.data.data || { items: [], summary: null });
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load wholesale catalogue", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddToCart = async (product) => {
    const quantity = Number(qtyMap[product.id] || product.moq || 1);
    try {
      const res = await apiClient.post("/wholesale/cart/items", {
        productId: product.id,
        quantity,
      });
      if (res.data?.success) {
        showToast(`Added ${quantity} x ${product.name} to B2B cart`, "success");
        const cartRes = await apiClient.get("/wholesale/cart");
        if (cartRes.data?.success) setCart(cartRes.data.data);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Could not add to B2B cart", "error");
    }
  };

  const handleRemoveCartItem = async (itemId) => {
    try {
      await apiClient.delete(`/wholesale/cart/items/${itemId}`);
      const cartRes = await apiClient.get("/wholesale/cart");
      if (cartRes.data?.success) setCart(cartRes.data.data);
    } catch (err) {
      showToast("Failed to remove item", "error");
    }
  };

  const handleSubmitPO = async () => {
    if (!cart.items || cart.items.length === 0) return;
    try {
      setSubmitting(true);
      const res = await apiClient.post("/purchase-orders", {
        deliveryMode,
        paymentMethod: "COD",
      });
      if (res.data?.success) {
        showToast(res.data.message || "Purchase Order submitted!", "success");
        setCart({ items: [], summary: null });
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to submit purchase order", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = products.filter(
    (p) =>
      p.name?.toLowerCase().includes(search.toLowerCase()) ||
      p.sku?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black uppercase tracking-wider mb-1">
            B2B Wholesale Distribution
          </span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Ruchi Store Wholesale Catalogue</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Order bulk stock directly from Ruchi Store warehouses with MOQ and slab pricing.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search wholesale SKUs..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-medium outline-hidden focus:border-rose-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="bg-white rounded-3xl p-8 border border-slate-200 text-xs text-slate-500">
              Loading wholesale catalogue...
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-2">
              <Package className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-900">No B2B wholesale items available</p>
              <p className="text-xs text-slate-500">Ask Ruchi Store Admin to enable B2B wholesale pricing on products.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((p) => (
                <div key={p.id} className="ruchi-glass-card rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">{p.name}</h3>
                        <p className="text-[11px] font-mono text-slate-500">
                          {p.sku || `SKU-${p.id}`} • MOQ: {p.moq}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-bold">
                        Warehouse: {p.warehouse_available_qty}
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-lg font-black text-rose-700">₹{p.effective_unit_price ?? p.base_wholesale_price}</span>
                      <span className="text-[11px] text-slate-500">/ {p.unit || "pack"}</span>
                    </div>

                    {p.tiers?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {p.tiers.map((t) => (
                          <span key={t.id} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                            {t.min_qty}+ @ ₹{t.unit_price}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <input
                      type="number"
                      min={p.moq || 1}
                      value={qtyMap[p.id] ?? p.moq ?? 1}
                      onChange={(e) => setQtyMap({ ...qtyMap, [p.id]: e.target.value })}
                      className="w-20 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddToCart(p)}
                      className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Add to B2B Cart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Wholesale Cart & Checkout */}
        <div className="ruchi-glass-card rounded-2xl p-5 h-fit space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ShoppingCart className="w-4 h-4 text-rose-600" />
            <h2 className="text-sm font-black text-slate-900">Wholesale Purchase Cart</h2>
          </div>

          {!cart.items || cart.items.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">Your B2B wholesale cart is empty.</p>
          ) : (
            <>
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {cart.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-xs bg-slate-50 p-2.5 rounded-xl">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{item.product?.name}</p>
                      <p className="text-[11px] text-slate-500">Qty: {item.quantity}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveCartItem(item.id)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="text-[11px] font-bold uppercase text-slate-500">Fulfilment Option</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMode("DELIVERY")}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      deliveryMode === "DELIVERY" ? "border-rose-600 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5" /> Ruchi Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMode("WAREHOUSE_PICKUP")}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      deliveryMode === "WAREHOUSE_PICKUP" ? "border-rose-600 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" /> Pickup
                  </button>
                </div>
              </div>

              {cart.summary && (
                <div className="space-y-1 text-xs pt-2 border-t border-slate-100">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>₹{cart.summary.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Estimated GST</span>
                    <span>₹{cart.summary.taxAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-black text-slate-900 text-sm pt-1">
                    <span>Estimated Total</span>
                    <span>₹{(cart.summary.totalAmount + (deliveryMode === "DELIVERY" ? 150 : 0)).toFixed(2)}</span>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitPO}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submitting ? "Submitting PO..." : "Submit Purchase Order"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
