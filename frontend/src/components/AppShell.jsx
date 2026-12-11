"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import Navbar from "./Navbar";
import MobileBottomNav from "./MobileBottomNav";
import Footer from "./Footer";
import { initFacebookSdk } from "../lib/facebook";

const CartDrawer = dynamic(() => import("./CartDrawer"), { ssr: false });
const ReplaceCartModal = dynamic(() => import("./ReplaceCartModal"), { ssr: false });
const AuthModal = dynamic(() => import("./AuthModal"), { ssr: false });
const LocationSelector = dynamic(() => import("./LocationSelector"), { ssr: false });
const CompleteProfileModal = dynamic(() => import("./CompleteProfileModal"), { ssr: false });

export default function AppShell({ children }) {
  const pathname = usePathname();
  const [authOpen, setAuthOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);

  // Defer Facebook JS SDK initialization until browser is idle to protect LCP/INP
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => initFacebookSdk(), { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(() => initFacebookSdk(), 2500);
    return () => clearTimeout(timer);
  }, []);

  // Check if current route belongs to a portal or standalone auth page
  const isPortalRoute =
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/shop-owner") ||
    pathname?.startsWith("/delivery") ||
    pathname?.startsWith("/warehouse") ||
    pathname?.startsWith("/finance") ||
    pathname === "/login";

  if (isPortalRoute) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8F8F8] text-[#191919]">
        <main className="flex-1 w-full">{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F8] text-[#191919]">
      {/* Top Customer Navbar */}
      <Navbar
        onOpenAuth={() => setAuthOpen(true)}
        onOpenLocation={() => setLocationOpen(true)}
      />

      {/* Main Content */}
      <main className="flex-1 w-full pb-20 md:pb-0">
        {children}
      </main>

      {/* Customer Footer */}
      <Footer />

      {/* Overlays / Modals (lazy-loaded on demand) */}
      <CartDrawer />
      <ReplaceCartModal />
      {authOpen && <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />}
      {locationOpen && (
        <LocationSelector
          isOpen={locationOpen}
          onClose={() => setLocationOpen(false)}
        />
      )}
      <CompleteProfileModal />

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav onOpenAuth={() => setAuthOpen(true)} />
    </div>
  );
}
