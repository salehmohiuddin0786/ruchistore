"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Store,
  LayoutDashboard,
  ShoppingBag,
  Package,
  Layers,
  IndianRupee,
  Settings,
  Tag,
  ArrowLeft,
  LogOut,
  Sparkles,
  Warehouse,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  FolderTree,
  Users,
  BarChart3,
  Bell,
  Percent,
  Search,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import apiClient from "../../api/apiClient";
import socket from "../../lib/socket";
import { useToast } from "../../context/ToastContext";
import PendingApprovalCard from "../../components/PendingApprovalCard";
import RuchiLogo from "../../components/RuchiLogo";
import { Breadcrumbs } from "../../components/portal/PortalUI";

export default function ShopOwnerLayout({ children }) {
  const pathname = usePathname();
  const isLoginRoute = pathname === "/shop-owner/login";

  const {
    user,
    isAuthenticated,
    isShopOwner,
    loading,
    login,
    logout,
  } = useAuth();

  const { showToast } = useToast();

  const [shop, setShop] = useState(null);
  const [isOpen, setIsOpen] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");

  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  /* =========================================================
     OWNER LOGIN
  ========================================================= */

  const handleOwnerLogin = async (e) => {
    e.preventDefault();

    setLoginLoading(true);
    setLoginError("");

    try {
      const result = await login(ownerEmail, ownerPassword);

      if (!result?.success) {
        setLoginError(result?.message || "Login failed.");
        return;
      }

      if (result?.user?.role !== "SHOP_OWNER") {
        setLoginError(
          "This account does not have Shop Owner permissions."
        );
        return;
      }
    } catch (error) {
      console.error("Shop owner login error:", error);

      setLoginError(
        error?.response?.data?.message ||
          error?.message ||
          "Unable to login."
      );
    } finally {
      setLoginLoading(false);
    }
  };

  /* =========================================================
     LOAD SHOP INFORMATION
  ========================================================= */

  const loadShopInfo = async () => {
    try {
      console.log("Loading shop information...");

      const response = await apiClient.get("/shop-owner/shop");

      console.log("Shop API response:", response?.data);

      if (!response?.data?.success) {
        console.warn(
          "Shop API returned unsuccessful response:",
          response?.data
        );
        return;
      }

      const shopData = response?.data?.data?.shop || response?.data?.data;

      if (!shopData) {
        console.warn("Shop API returned no shop data.");
        return;
      }

      setShop(shopData);
      const isStoreOpen =
        shopData?.is_open !== undefined
          ? Boolean(shopData.is_open)
          : Boolean(shopData?.isOpen);
      setIsOpen(isStoreOpen);

      /* =====================================================
         SOCKET CONNECTION
      ===================================================== */

      if (shopData?.id) {
        try {
          socket.connect();

          socket.emit("shop:join", {
            shopId: shopData.id,
          });

          // Prevent duplicate listeners
          socket.off("shop:new_order");

          socket.on("shop:new_order", (order) => {
            showToast(
              `🔔 New Order Received: #${
                order?.orderNumber ||
                order?.id ||
                "New"
              } (₹${order?.totalAmount || 0})`,
              "info"
            );
          });
        } catch (socketError) {
          console.error(
            "Socket connection error:",
            socketError
          );
        }
      }
    } catch (error) {
      const status = error?.response?.status;
      const data = error?.response?.data;

      console.error("❌ Shop information request failed:", {
        status,
        data,
        message: error?.message,
      });

      /* =====================================================
         SESSION EXPIRED
      ===================================================== */

      if (status === 401) {
        showToast(
          "Your session has expired. Please sign in again.",
          "error"
        );

        logout();
        return;
      }

      /* =====================================================
         FORBIDDEN
      ===================================================== */

      if (status === 403) {
        showToast(
          "This account does not have Shop Owner permission.",
          "error"
        );

        return;
      }

      /* =====================================================
         OTHER ERRORS
      ===================================================== */

      showToast(
        data?.message ||
          "Unable to load shop information.",
        "error"
      );
    }
  };

  /* =========================================================
     LOAD SHOP WHEN AUTHENTICATED
  ========================================================= */

  useEffect(() => {
    if (!isLoginRoute && !loading && isAuthenticated && isShopOwner) {
      loadShopInfo();
      apiClient
        .get("/shop-owner/notifications")
        .then((res) => {
          if (res.data?.success) {
            const list = res.data.data?.alerts || [];
            setUnreadAlerts(list.length);
          }
        })
        .catch(() => {});
    }
  }, [isLoginRoute, loading, isAuthenticated, isShopOwner]);

  /* =========================================================
     CLEANUP SOCKET
  ========================================================= */

  useEffect(() => {
    return () => {
      socket.off("shop:new_order");
    };
  }, []);

  /* =========================================================
     TOGGLE SHOP STATUS
  ========================================================= */

  const toggleStoreStatus = async () => {
    const nextState = !isOpen;

    try {
      const response = await apiClient.put(
        "/shop-owner/shop/status",
        {
          isOpen: nextState,
        }
      );

      if (response?.data?.success) {
        setIsOpen(nextState);
        setShop((prev) =>
          prev ? { ...prev, is_open: nextState, isOpen: nextState } : null
        );

        showToast(
          nextState
            ? "Store is now OPEN for customer orders"
            : "Store is now CLOSED",
          "success"
        );
      } else {
        showToast(
          response?.data?.message ||
            "Unable to update store status.",
          "error"
        );
      }
    } catch (error) {
      console.error(
        "Store status update error:",
        error?.response?.data || error
      );

      showToast(
        error?.response?.data?.message ||
          "Unable to update store status.",
        "error"
      );
    }
  };

  /* =========================================================
     NAVIGATION
  ========================================================= */

  const navGroups = [
    {
      title: "Retail Operations",
      links: [
        { href: "/shop-owner/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/shop-owner/orders", label: "Orders", icon: ShoppingBag },
        { href: "/shop-owner/products", label: "Products", icon: Package },
        { href: "/shop-owner/categories", label: "Categories", icon: FolderTree },
        { href: "/shop-owner/inventory", label: "My Inventory", icon: Layers },
      ],
    },
    {
      title: "Warehouse & Wholesale",
      links: [
        { href: "/shop-owner/warehouse", label: "Warehouse Catalogue", icon: Warehouse },
        { href: "/shop-owner/transfers", label: "Stock Transfers", icon: Layers },
        { href: "/shop-owner/purchase-orders", label: "Wholesale Orders", icon: ShoppingBag },
      ],
    },
    {
      title: "Customers, Staff & Growth",
      links: [
        { href: "/shop-owner/customers", label: "Customers & Reviews", icon: Users },
        { href: "/shop-owner/analytics", label: "Analytics & Reports", icon: BarChart3 },
        { href: "/shop-owner/offers", label: "Offers & Campaigns", icon: Percent },
        { href: "/shop-owner/coupons", label: "Coupons", icon: Tag },
      ],
    },
    {
      title: "Finance & Store",
      links: [
        { href: "/shop-owner/earnings", label: "Earnings & Settlements", icon: IndianRupee },
        { href: "/shop-owner/staff", label: "Staff & Permissions", icon: Users },
        { href: "/shop-owner/notifications", label: "Notifications", icon: Bell },
        { href: "/shop-owner/profile", label: "Store Profile", icon: Store },
        { href: "/shop-owner/settings", label: "Settings", icon: Settings },
      ],
    },
  ];

  const router = useRouter();

  useEffect(() => {
    if (!loading && (!isAuthenticated || !isShopOwner) && pathname !== "/shop-owner/login") {
      router.replace("/shop-owner/login");
    }
  }, [loading, isAuthenticated, isShopOwner, pathname, router]);

  if (isLoginRoute) {
    return <>{children}</>;
  }

  /* =========================================================
     LOADING STATE
  ========================================================= */

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#191919] flex flex-col items-center justify-center space-y-3">
        <Store className="w-10 h-10 text-[#DA2627] animate-pulse" />
        <p className="text-xs text-[#6B7280] font-bold">Verifying store credentials & security permissions...</p>
      </div>
    );
  }

  /* =========================================================
     PENDING ADMIN APPROVAL SCREEN
  ========================================================= */

  if (
    !loading &&
    isAuthenticated &&
    isShopOwner &&
    (shop?.status === "PENDING" || user?.shopStatus === "PENDING")
  ) {
    return (
      <PendingApprovalCard
        type="SHOP_OWNER"
        userName={user?.name}
        entityName={shop?.name || user?.name + "'s Store"}
        onRefresh={loadShopInfo}
        onLogout={logout}
      />
    );
  }

  /* =========================================================
     UNAUTHENTICATED / ACCESS DENIED - ROUTE PROTECTION
  ========================================================= */

  if (!isAuthenticated || !isShopOwner) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#191919] flex flex-col items-center justify-center p-4 space-y-4 text-center">
        <Store className="w-12 h-12 text-[#DA2627] animate-pulse" />
        <h2 className="text-xl font-black text-[#191919]">Merchant Authentication Required</h2>
        <p className="text-xs text-[#6B7280] max-w-sm">
          You need an approved Shop Owner account to view this portal. Redirecting to merchant login...
        </p>
        <Link
          href="/shop-owner/login"
          className="px-6 py-3 rounded-xl bg-[#DA2627] hover:bg-[#B91C1C] text-white font-bold text-xs shadow-lg shadow-[#DA2627]/25 transition-all"
        >
          Go to Shop Owner Login
        </Link>
      </div>
    );
  }

  /* =========================================================
     SHOP OWNER PORTAL
  ========================================================= */

  return (
    <div className="shop-owner-portal min-h-screen lg:h-screen lg:overflow-hidden bg-[#FAF9F7] text-[#191919] flex flex-col lg:flex-row">
      {/* Mobile Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#191919]/55 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Fixed 100vh Collapsible Dark-Glass Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 h-screen shrink-0 bg-[#191919]/95 backdrop-blur-xl text-white border-r border-white/10 flex flex-col justify-between shadow-2xl transition-all duration-200 ${
          sidebarCollapsed ? "lg:w-20" : "lg:w-64"
        } ${mobileNavOpen ? "translate-x-0 w-64" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <Link href="/shop-owner/dashboard" className="flex items-center gap-2.5 min-w-0">
              <RuchiLogo showText={!sidebarCollapsed} dark size="sm" subtitle={shop?.name || "Shop Owner Panel"} />
            </Link>

            <button
              type="button"
              aria-label="Toggle sidebar"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="hidden lg:flex p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Grouped Navigation */}
          <nav className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-5">
            {navGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                {!sidebarCollapsed && (
                  <p className="px-3 text-[10px] font-black uppercase tracking-wider text-white/45">
                    {group.title}
                  </p>
                )}
                {group.links.map((link) => {
                  const Icon = link.icon;
                  const isActive = pathname === link.href || (link.href !== "/shop-owner/dashboard" && pathname.startsWith(link.href + "/"));
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      title={sidebarCollapsed ? link.label : undefined}
                      onClick={() => setMobileNavOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                        isActive
                          ? "bg-[#DA2627] text-white shadow-xs"
                          : "text-white/75 hover:bg-white/10 hover:text-white"
                      } ${sidebarCollapsed ? "justify-center" : ""}`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!sidebarCollapsed && <span className="truncate">{link.label}</span>}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Footer Identity & Actions */}
        <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
          {!sidebarCollapsed && (
            <div className="px-2.5 py-2 rounded-xl bg-white/5 border border-white/10">
              <p className="text-[11px] font-bold text-white truncate">{user?.name || "Merchant"}</p>
              <p className="text-[10px] text-white/60 truncate">{user?.email || user?.phone}</p>
            </div>
          )}
          <Link
            href="/"
            title="Storefront"
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-white/70 hover:bg-white/10 hover:text-white ${sidebarCollapsed ? "justify-center" : ""}`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Storefront</span>}
          </Link>
          <button
            type="button"
            onClick={logout}
            title="Sign Out"
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 text-white hover:bg-[#DA2627] transition-colors cursor-pointer ${sidebarCollapsed ? "justify-center" : ""}`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Independent Scrollable Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col lg:h-screen lg:overflow-hidden">
        <header className="h-16 ruchi-glass-header sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white text-[#191919] border border-[#191919]/20 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <Breadcrumbs rootLabel={shop?.name || "Shop Owner"} rootHref="/shop-owner/dashboard" />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (globalSearch.trim()) {
                  router.push(`/shop-owner/products?q=${encodeURIComponent(globalSearch.trim())}`);
                }
              }}
              className="hidden xl:flex items-center relative w-56"
            >
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Quick search products..."
                aria-label="Quick search products"
                className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs"
              />
            </form>
            <Link
              href="/shop-owner/warehouse"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-xs font-bold text-[#191919] hover:border-[#DC2626]/40 hover:text-[#DC2626] transition-colors"
            >
              <Warehouse className="w-3.5 h-3.5 text-[#DC2626]" />
              Order Stock
            </Link>
            <Link
              href="/shop-owner/notifications"
              className="relative p-2 rounded-xl bg-white/80 border border-[#E5E7EB] text-[#191919] hover:border-[#DC2626]/40 transition-colors"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadAlerts > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#DC2626] text-white text-[9px] font-black flex items-center justify-center">
                  {unreadAlerts > 9 ? "9+" : unreadAlerts}
                </span>
              )}
            </Link>
            <Link
              href="/shop-owner/profile"
              className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-[#E5E7EB] hover:border-[#DC2626]/30 transition-colors"
              title="Store Profile"
            >
              <div className="w-6 h-6 rounded-full bg-[#DC2626] text-white text-[10px] font-black flex items-center justify-center">
                {(user?.name || "S").slice(0, 1).toUpperCase()}
              </div>
              <span className="text-xs font-bold text-[#191919] max-w-[100px] truncate">
                {user?.name || "Merchant"}
              </span>
            </Link>
            <button
              type="button"
              onClick={toggleStoreStatus}
              className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
                isOpen
                  ? "bg-[#16A34A] text-white shadow-xs"
                  : "bg-[#F8F8F8] text-[#6B7280] border border-[#E5E7EB] hover:bg-[#E5E7EB]"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isOpen ? "bg-white animate-pulse" : "bg-[#DC2626]"}`} />
              {isOpen ? "Store Open" : "Store Closed"}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 flex flex-col justify-between">
          <div className="max-w-7xl w-full mx-auto">{children}</div>

          <footer className="max-w-7xl w-full mx-auto mt-12 pt-6 border-t border-[#E5E7EB] text-xs text-[#6B7280] flex flex-col sm:flex-row items-center justify-between gap-3">
            <p>© 2026 Ruchi Store. All rights reserved.</p>
            <span>Support: support@digitalcrowdtech.in | +91 9985960692</span>
          </footer>
        </main>
      </div>
    </div>
  );
}