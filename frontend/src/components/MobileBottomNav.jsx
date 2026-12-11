"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Layers, Search, Clock, ShoppingBag } from "lucide-react";
import { useCart } from "../context/CartContext";

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { cartCount, setIsCartOpen } = useCart();

  const navItems = [
    { label: "Home", href: "/", icon: Home },
    { label: "Categories", href: "/categories", icon: Layers },
    { label: "Search", href: "/search", icon: Search },
    { label: "Orders", href: "/orders", icon: Clock },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200/80 shadow-lg px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href;

        return (
          <Link
            key={item.label}
            href={item.href}
            className={`flex flex-col items-center justify-center min-w-[52px] min-h-[44px] py-1 px-2.5 rounded-xl transition-colors ${
              isActive ? "text-[#DA2627] font-bold" : "text-[#6B7280] hover:text-[#191919]"
            }`}
          >
            <Icon className={`w-5 h-5 ${isActive ? "stroke-[2.5]" : "stroke-[1.75]"}`} />
            <span className="text-[10px] mt-0.5">{item.label}</span>
          </Link>
        );
      })}

      {/* Cart Trigger */}
      <button
        type="button"
        aria-label="Open shopping cart"
        onClick={() => setIsCartOpen(true)}
        className="flex flex-col items-center justify-center min-w-[52px] min-h-[44px] py-1 px-2.5 rounded-xl text-[#191919] relative cursor-pointer"
      >
        <div className="relative">
          <ShoppingBag className="w-5 h-5 stroke-[2] text-[#DA2627]" />
          {cartCount > 0 && (
            <span className="absolute -top-1.5 -right-2.5 bg-[#DA2627] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
              {cartCount}
            </span>
          )}
        </div>
        <span className="text-[10px] mt-0.5 font-semibold text-[#DA2627]">Cart</span>
      </button>
    </nav>
  );
}
