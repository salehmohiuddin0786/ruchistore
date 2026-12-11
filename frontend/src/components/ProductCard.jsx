"use client";

import React, { useState, memo } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus, Minus, Heart, ShoppingBag, Clock } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import apiClient from "../api/apiClient";
import { useToast } from "../context/ToastContext";
import { isShopOpen } from "../lib/shopUtils";
import { resolveImageUrl, FALLBACK_PRODUCT_IMAGE } from "../utils/imageUrl";

function ProductCard({ product }) {
  const { cartItems, addToCart, updateQuantity } = useCart();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [isWishlisted, setIsWishlisted] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedImage = imgFailed
    ? FALLBACK_PRODUCT_IMAGE
    : resolveImageUrl(product.image, product.category?.image);

  // Check if item is already in cart
  const cartItem = cartItems.find(
    (item) =>
      item.product?.id === product.id ||
      item.product_id === product.id ||
      item.productId === product.id ||
      item.id === product.id
  );
  const quantityInCart = cartItem ? cartItem.quantity : 0;

  const price = parseFloat(product.price);
  const discountPrice = product.discount_price ? parseFloat(product.discount_price) : null;
  const effectivePrice = discountPrice || price;

  const discountPercent = discountPrice
    ? Math.round(((price - discountPrice) / price) * 100)
    : 0;

  const handleToggleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated) {
      showToast("Please sign in to save favorite items", "info");
      return;
    }

    try {
      const res = await apiClient.post("/favorites/product", { productId: product.id });
      setIsWishlisted(res.data.isFavorite);
      showToast(res.data.message);
    } catch (err) {
      showToast("Could not update favorites", "error");
    }
  };

  const isShopClosed = product.shop ? !isShopOpen(product.shop) : false;

  const handleAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isShopClosed) {
      showToast("This store is currently closed and not accepting orders", "warning");
      return;
    }
    addToCart(product, 1);
  };

  const handleIncrement = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (cartItem) {
      updateQuantity(cartItem.id || cartItem.product_id || product.id, quantityInCart + 1);
    }
  };

  const handleDecrement = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (cartItem) {
      updateQuantity(cartItem.id || cartItem.product_id || product.id, quantityInCart - 1);
    }
  };

  return (
    <div
      className="group relative bg-white rounded-2xl sm:rounded-3xl p-2.5 sm:p-3.5 border border-slate-100 hover:border-slate-200 shadow-2xs hover:shadow-xl hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between"
    >
      <div>
        {/* Image & Badges Container */}
        <Link href={`/product/${product.id}`} className="block relative aspect-square w-full rounded-2xl bg-slate-50 overflow-hidden mb-3">
          <Image
            src={resolvedImage}
            alt={product.name}
            fill
            unoptimized
            sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 20vw"
            onError={() => setImgFailed(true)}
            className="object-cover group-hover:scale-105 transition-transform duration-300"
          />

          {/* Discount Badge */}
          {discountPercent > 0 && (
            <span className="absolute top-2.5 left-2.5 bg-[#DC2626] text-white text-[11px] font-black px-2 py-0.5 rounded-lg shadow-sm">
              {discountPercent}% OFF
            </span>
          )}

          {/* 10-15 Min Delivery Tag */}
          <span className="absolute bottom-2.5 left-2.5 bg-white/95 backdrop-blur-xs text-[#191919] text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 shadow-2xs border border-[#E5E7EB]/80">
            <Clock className="w-3 h-3 text-[#DC2626]" />
            {product.shop?.estimated_delivery_time || "10-15 min"}
          </span>

          {/* Wishlist Button */}
          <button
            type="button"
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            onClick={handleToggleWishlist}
            className={`absolute top-2 right-2 p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full backdrop-blur-md transition-colors ${
              isWishlisted
                ? "bg-rose-50 text-rose-600"
                : "bg-white/80 text-slate-400 hover:text-rose-500 hover:bg-white"
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? "fill-current" : ""}`} />
          </button>
        </Link>

        {/* Product Details */}
        <Link href={`/product/${product.id}`} className="block">
          <span className="text-[11px] font-semibold text-slate-400 block truncate">
            {product.unit_value || product.unit}
          </span>
          <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#DA2627] transition-colors line-clamp-2 mt-0.5">
            {product.name}
          </h3>
        </Link>
      </div>

      {/* Price & Add to Cart Action */}
      <div className="mt-2.5 sm:mt-3 pt-2 border-t border-slate-50 flex items-center justify-between gap-1.5">
        <div className="min-w-0">
          <span className="text-sm sm:text-base font-black text-slate-900">₹{effectivePrice}</span>
          {discountPrice && (
            <span className="text-[11px] sm:text-xs text-slate-400 line-through ml-1 font-medium">
              ₹{price}
            </span>
          )}
        </div>

        {/* Quantity or Add Button */}
        {isShopClosed ? (
          <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-500 font-bold text-[11px] uppercase tracking-wider select-none">
            Store Closed
          </span>
        ) : quantityInCart > 0 ? (
          <div className="flex items-center gap-1 sm:gap-1.5 bg-[#DC2626]/5 border border-[#DC2626]/25 p-0.5 rounded-xl shrink-0">
            <button
              type="button"
              aria-label={`Decrease quantity of ${product.name}`}
              onClick={handleDecrement}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white text-[#DC2626] font-bold flex items-center justify-center hover:bg-red-50 shadow-2xs text-xs active:scale-95 transition-transform cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-black text-[#191919] w-4 text-center">
              {quantityInCart}
            </span>
            <button
              type="button"
              aria-label={`Increase quantity of ${product.name}`}
              onClick={handleIncrement}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#DC2626] text-white font-bold flex items-center justify-center hover:bg-[#B91C1C] shadow-2xs text-xs active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            aria-label={`Add ${product.name} to cart`}
            onClick={handleAdd}
            className="px-2.5 sm:px-3.5 py-1.5 min-h-[34px] rounded-xl bg-red-50 hover:bg-[#DC2626] text-[#DC2626] hover:text-white border border-red-200 hover:border-transparent text-xs font-bold transition-all active:scale-95 shadow-2xs cursor-pointer flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            ADD
          </button>
        )}
      </div>
    </div>
  );
}

export default memo(ProductCard);
