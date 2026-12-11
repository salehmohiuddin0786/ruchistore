"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bike,
  LayoutDashboard,
  Package,
  IndianRupee,
  User,
  Power,
  ShieldAlert,
  ArrowLeft,
  LogOut,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import apiClient from "../../api/apiClient";
import socket from "../../lib/socket";
import { useToast } from "../../context/ToastContext";
import PendingApprovalCard from "../../components/PendingApprovalCard";
import RuchiLogo from "../../components/RuchiLogo";

export default function DeliveryLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginRoute = pathname === "/delivery/login";

  const { user, isAuthenticated, isDeliveryPartner, loading, login, logout } = useAuth();
  const { showToast } = useToast();

  const [partnerProfile, setPartnerProfile] = useState(null);
  const [isOnline, setIsOnline] = useState(false);
  const [incomingOffer, setIncomingOffer] = useState(null);
  const [countdown, setCountdown] = useState(30);

  const [deliveryEmail, setDeliveryEmail] = useState("");
  const [deliveryPassword, setDeliveryPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const handleDeliveryLogin = async (e) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    const res = await login(deliveryEmail, deliveryPassword);
    setLoginLoading(false);
    if (!res.success) {
      setLoginError(res.message);
    } else if (res.user.role !== "DELIVERY_PARTNER") {
      setLoginError("This account does not have Delivery Partner permissions.");
    }
  };

  useEffect(() => {
    if (!isLoginRoute && isAuthenticated) {
      loadDeliveryProfile();
    }
  }, [isLoginRoute, isAuthenticated]);

  useEffect(() => {
    if (!loading && (!isAuthenticated || !isDeliveryPartner) && pathname !== "/delivery/login") {
      router.replace("/delivery/login");
    }
  }, [loading, isAuthenticated, isDeliveryPartner, pathname, router]);


  const loadDeliveryProfile = async () => {
    try {
      const res = await apiClient.get("/delivery/profile");
      if (res.data?.success) {
        const p = res.data.data;
        setPartnerProfile(p);
        setIsOnline(p.isOnline);

        // Join delivery socket room
        socket.connect();
        socket.emit("delivery:join", { partnerId: p.id });

        // Listen for new delivery assignment offers (30-second window)
        socket.on("delivery:offer", (offer) => {
          setIncomingOffer(offer);
          setCountdown(30);
          showToast(`⚡ New Delivery Offer: ₹${offer.estimatedEarnings || 45}`, "info");
        });
      }
    } catch (err) {
      console.error("Delivery profile load error", err);
    }
  };

  // 30-second countdown timer for incoming delivery request
  useEffect(() => {
    let timer;
    if (incomingOffer && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    } else if (incomingOffer && countdown === 0) {
      // Offer expired
      setIncomingOffer(null);
      showToast("Delivery offer expired and reassigned to next partner", "warning");
    }
    return () => clearInterval(timer);
  }, [incomingOffer, countdown]);

  // GPS Location streaming when online
  useEffect(() => {
    let watchId;
    if (isOnline && partnerProfile?.id && navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          socket.emit("delivery:update_location", {
            partnerId: partnerProfile.id,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        (err) => console.log("GPS watch error", err),
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
      );
    }
    return () => {
      if (watchId) navigator.geolocation.clearWatch(watchId);
    };
  }, [isOnline, partnerProfile]);

  const toggleOnline = async () => {
    try {
      const nextState = !isOnline;
      const res = await apiClient.put("/delivery/status", { isOnline: nextState });
      if (res.data?.success) {
        setIsOnline(nextState);
        showToast(nextState ? "You are now ONLINE and ready for orders" : "You are now OFFLINE", "success");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update status", "error");
    }
  };

  const handleAcceptOffer = async (assignmentId) => {
    try {
      const res = await apiClient.post(`/delivery/assignments/${assignmentId}/accept`);
      if (res.data?.success) {
        showToast("Delivery accepted! Navigate to the store.", "success");
        setIncomingOffer(null);
        router.push(`/delivery/order/${res.data.data?.orderId || incomingOffer.orderId}`);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Offer was already accepted or expired", "error");
      setIncomingOffer(null);
    }
  };

  const handleRejectOffer = async (assignmentId) => {
    try {
      await apiClient.post(`/delivery/assignments/${assignmentId}/reject`);
      setIncomingOffer(null);
      showToast("Offer rejected", "info");
    } catch (err) {
      setIncomingOffer(null);
    }
  };

  const navLinks = [
    { href: "/delivery/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/delivery/orders", label: "Customer Deliveries", icon: Package },
    { href: "/delivery/transfers", label: "Warehouse Transfers", icon: Bike },
    { href: "/delivery/earnings", label: "Earnings", icon: IndianRupee },
    { href: "/delivery/profile", label: "Rider Profile", icon: User },
  ];

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (
    !loading &&
    isAuthenticated &&
    isDeliveryPartner &&
    (partnerProfile?.status === "PENDING" ||
      partnerProfile?.isApproved === false ||
      partnerProfile?.is_approved === false ||
      user?.deliveryStatus === "PENDING")
  ) {
    return (
      <PendingApprovalCard
        type="DELIVERY_PARTNER"
        userName={user?.name}
        entityName="Delivery Partner Fleet"
        onRefresh={loadDeliveryProfile}
        onLogout={logout}
      />
    );
  }
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#191919] flex flex-col items-center justify-center space-y-3">
        <Bike className="w-10 h-10 text-[#DA2627] animate-bounce" />
        <p className="text-xs text-[#6B7280] font-bold">Verifying rider fleet credentials & active permissions...</p>
      </div>
    );
  }

  if (!isAuthenticated || !isDeliveryPartner) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#191919] flex flex-col items-center justify-center p-4 space-y-4 text-center">
        <Bike className="w-12 h-12 text-[#DA2627] animate-pulse" />
        <h2 className="text-xl font-black text-[#191919]">Rider Authentication Required</h2>
        <p className="text-xs text-[#6B7280] max-w-sm">
          You need an approved Delivery Partner account to access the rider console. Redirecting to login...
        </p>
        <Link
          href="/delivery/login"
          className="px-6 py-3 rounded-xl bg-[#DA2627] hover:bg-[#B91C1C] text-white font-black text-xs shadow-lg shadow-[#DA2627]/25 transition-all"
        >
          Go to Delivery Login
        </Link>
      </div>
    );
  }


  return (
    <div className="delivery-portal min-h-screen bg-[#F8F8F8] text-[#191919] flex flex-col">
      {/* Top Delivery Header */}
      <header className="bg-[#191919] text-white sticky top-0 z-40 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href="/" className="text-white/60 hover:text-white transition-colors shrink-0">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <RuchiLogo size="sm" dark subtitle="Delivery Partner" />
          </div>

          {/* Online / Offline Toggle Button & Sign Out */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleOnline}
              className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                isOnline
                  ? "bg-[#16A34A] text-white shadow-md shadow-[#16A34A]/20"
                  : "bg-white/10 text-white/70 border border-white/15 hover:text-white"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isOnline ? "bg-white animate-ping" : "bg-[#DA2627]"}`} />
              {isOnline ? "Online" : "Offline"}
            </button>

            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#DA2627] text-white/80 hover:text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-white/10 py-2">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors ${
                  isActive
                    ? "bg-[#DA2627] text-white"
                    : "text-white/70 hover:text-white hover:bg-white/10"
                }`}
              >
                <Icon className="w-4 h-4" />
                {link.label}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Main Delivery Partner Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 flex flex-col justify-between">
        <div>{children}</div>

        {/* Delivery Partner Portal Footer */}
        <footer className="mt-12 pt-6 border-t border-[#E5E7EB] text-xs text-[#6B7280] flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© 2026 Ruchi Store. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <span>Rider Desk: support@digitalcrowdtech.in | +91 9985960692</span>
            <a href="https://digitalcrowdtech.in/#" target="_blank" rel="noreferrer" className="text-[#DA2627] font-bold hover:underline">
              @digitalcrowdtech
            </a>
          </div>
        </footer>
      </main>

      {/* Mobile-First Bottom Navigation */}
      <nav
        aria-label="Rider mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-[#E5E7EB] shadow-lg px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around"
      >
        {navLinks.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href || pathname.startsWith(link.href + "/");
          const shortLabel = link.label.split(" ")[0];
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 px-2 rounded-xl transition-colors ${
                isActive ? "text-[#DC2626] font-bold" : "text-[#6B7280] hover:text-[#191919]"
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? "stroke-[2.5]" : "stroke-[1.75]"}`} />
              <span className="text-[10px] mt-0.5">{shortLabel}</span>
            </Link>
          );
        })}
      </nav>

      {/* 30-Second Incoming Delivery Modal */}
      {incomingOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#191919]/80 backdrop-blur-xs">
          <div className="bg-[#FFFFFF] rounded-3xl p-5 sm:p-6 w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl border-4 border-[#16A34A] space-y-5">
            {/* Header with 30s Countdown */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2 text-[#16A34A] font-black">
                <Bike className="w-6 h-6 animate-pulse" />
                <span className="text-sm sm:text-base uppercase tracking-wider">NEW DELIVERY REQUEST</span>
              </div>
              <div className="w-9 h-9 rounded-full bg-[#16A34A]/10 text-[#16A34A] font-black text-sm flex items-center justify-center border-2 border-[#16A34A] shrink-0">
                {countdown}s
              </div>
            </div>

            {/* Offer details */}
            <div className="space-y-3 bg-[#F8F8F8] p-4 rounded-2xl border border-[#E5E7EB] text-xs">
              <div className="flex justify-between items-center text-[#191919] font-bold">
                <span>Estimated Partner Earnings:</span>
                <span className="text-xl font-black text-[#16A34A]">
                  ₹{incomingOffer.estimatedEarnings || 45}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E5E7EB] space-y-1.5">
                <p className="text-[#6B7280]">
                  <strong className="text-[#191919]">Pickup:</strong> {incomingOffer.shopName || "Ruchi Mart"}
                </p>
                <p className="text-[#6B7280]">
                  <strong className="text-[#191919]">Drop:</strong> {incomingOffer.customerAddress || "Madhapur, Hyderabad"}
                </p>
                <p className="text-[#6B7280]">
                  Approx Distance: {incomingOffer.distanceKm || "2.1"} km • 10-15 Min SLA
                </p>
              </div>
            </div>

            {/* Accept / Reject Buttons */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleRejectOffer(incomingOffer.assignmentId || incomingOffer.id)}
                className="py-3 rounded-2xl bg-[#F8F8F8] hover:bg-[#E5E7EB] text-[#191919] font-bold text-xs transition-colors cursor-pointer"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => handleAcceptOffer(incomingOffer.assignmentId || incomingOffer.id)}
                className="py-3 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white font-black text-xs shadow-lg shadow-[#16A34A]/25 transition-colors cursor-pointer"
              >
                Accept Order ({countdown}s)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
