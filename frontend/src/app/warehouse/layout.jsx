"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  LogOut,
  ArrowLeft,
  PackagePlus,
  Layers,
  RotateCcw,
  MapPin,
  ClipboardCheck,
  ListChecks,
  ShoppingBag,
  Package,
  FolderTree,
  FileSpreadsheet,
  ArrowLeftRight,
  Truck,
  ClipboardList,
  BarChart3,
  Users,
  Bell,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import apiClient from "../../api/apiClient";
import { useAuth } from "../../context/AuthContext";
import RuchiLogo from "../../components/RuchiLogo";

export default function WarehouseLayout({ children }) {
  const pathname = usePathname();
  const { user, isAuthenticated, loading, login, logout } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [orderCounts, setOrderCounts] = useState({});
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const isAllowed = isAuthenticated && ["WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "ADMIN"].includes(user?.role);

  useEffect(() => {
    if (!isAllowed) return;
    apiClient
      .get("/warehouse/orders?limit=1")
      .then((res) => {
        if (res.data?.success) setOrderCounts(res.data.data?.counts || {});
      })
      .catch(() => {});
  }, [isAllowed, pathname]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    const res = await login(email, password);
    setLoginLoading(false);
    if (!res?.success) {
      setLoginError(res?.message || "Login failed");
    } else if (!["WAREHOUSE_STAFF", "WAREHOUSE_MANAGER", "ADMIN"].includes(res?.user?.role)) {
      setLoginError("This account does not have Warehouse Staff or Manager permissions.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] flex items-center justify-center text-xs font-bold text-[#6B7280]">
        Verifying Warehouse Staff credentials...
      </div>
    );
  }

  if (!isAllowed) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#FFFFFF] rounded-3xl border border-[#E5E7EB] shadow-lg p-6 space-y-5">
          <RuchiLogo size="md" subtitle="Ruchi Warehouse Portal" />

          {loginError && (
            <div className="p-3 rounded-xl bg-[#DA2627]/10 border border-[#DA2627]/25 text-xs font-semibold text-[#DA2627]">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="text"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Staff Email or Phone"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs font-medium focus:border-[#DA2627] outline-hidden"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-xs font-medium focus:border-[#DA2627] outline-hidden"
            />
            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 rounded-xl bg-[#DA2627] hover:bg-[#B91C1C] text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              {loginLoading ? "Signing in..." : "Sign In to Warehouse"}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs pt-1">
            <Link href="/" className="font-semibold text-[#6B7280] hover:text-[#191919]">
              ← Return to Storefront
            </Link>
            <Link href="/login" className="font-bold text-[#DA2627] hover:underline">
              Demo Login →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isManager = ["WAREHOUSE_MANAGER", "ADMIN"].includes(user?.role);

  const navGroups = [
    {
      title: "Overview",
      items: [
        { href: "/warehouse/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/warehouse/notifications", label: "Notifications", icon: Bell },
      ],
    },
    {
      title: "Catalog & Stock",
      items: [
        { href: "/warehouse/products", label: "Products", icon: Package },
        { href: "/warehouse/categories", label: "Categories", icon: FolderTree },
        { href: "/warehouse/inventory", label: "Inventory / Stock", icon: Layers },
        { href: "/warehouse/bulk-upload", label: "Bulk Excel Upload", icon: FileSpreadsheet },
        { href: "/warehouse/movements", label: "Stock Movements", icon: ArrowLeftRight },
      ],
    },
    {
      title: "Orders & Procurement",
      items: [
        { href: "/warehouse/orders", label: "Wholesale Orders", icon: ShoppingBag, badge: orderCounts.ALL },
        { href: "/warehouse/transfers", label: "Shop Stock Transfers", icon: ArrowLeftRight },
        { href: "/warehouse/suppliers", label: "Suppliers & POs", icon: Truck },
        { href: "/warehouse/receiving", label: "Goods Received", icon: PackagePlus },
      ],
    },
    {
      title: "Audit, Ops & Reports",
      items: [
        { href: "/warehouse/audit", label: "Stock Audit", icon: ClipboardList },
        { href: "/warehouse/adjustments", label: "Adjustments", icon: ClipboardCheck },
        { href: "/warehouse/returns", label: "Returns", icon: RotateCcw },
        { href: "/warehouse/locations", label: "Locations", icon: MapPin },
        { href: "/warehouse/reports", label: "Reports & Analytics", icon: BarChart3 },
        ...(isManager ? [{ href: "/warehouse/staff", label: "Staff & Permissions", icon: Users }] : []),
        { href: "/warehouse/tasks", label: "Tasks & Settings", icon: ListChecks },
      ],
    },
  ];

  return (
    <div className="warehouse-portal min-h-screen lg:h-screen lg:overflow-hidden bg-gradient-to-br from-[#F8F8F8] via-[#FFFFFF] to-[#FEF2F2]/60 text-[#191919] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#191919]/95 backdrop-blur-md text-white border-b border-white/10 px-4 py-3 flex items-center justify-between shrink-0">
        <RuchiLogo size="sm" dark subtitle={`Warehouse • ${user?.role || ""}`} />
        <button
          type="button"
          aria-label="Toggle warehouse navigation"
          onClick={() => setMobileNavOpen(!mobileNavOpen)}
          className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
        >
          {mobileNavOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* Mobile Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#191919]/55 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Permanently Fixed / Viewport-Locked Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 h-screen shrink-0 bg-[#191919]/95 backdrop-blur-xl text-white border-r border-white/10 p-3 flex flex-col justify-between shadow-2xl transition-all duration-200 ${
          sidebarCollapsed ? "lg:w-20" : "lg:w-64"
        } ${mobileNavOpen ? "translate-x-0 w-64" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex flex-col min-h-0 flex-1 space-y-4">
          <div className="px-2 pb-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <RuchiLogo showText={!sidebarCollapsed} size="sm" dark subtitle={`WMS • ${user?.role?.replace("WAREHOUSE_", "") || ""}`} />
            <button
              type="button"
              aria-label="Collapse sidebar"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="hidden lg:flex p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
            >
              {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto no-scrollbar space-y-4 pr-0.5">
            {navGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                {!sidebarCollapsed && (
                  <p className="px-3 text-[10px] font-black uppercase tracking-wider text-white/40">
                    {group.title}
                  </p>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={sidebarCollapsed ? item.label : undefined}
                      onClick={() => setMobileNavOpen(false)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all duration-150 ${
                        isActive
                          ? "bg-gradient-to-r from-[#DC2626] to-[#B91C1C] text-white shadow-md shadow-[#DC2626]/25"
                          : "text-white/75 hover:bg-white/10 hover:text-white"
                      } ${sidebarCollapsed ? "justify-center" : ""}`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!sidebarCollapsed && item.badge !== undefined && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                            isActive ? "bg-white/20 text-white" : "bg-[#DC2626] text-white"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="pt-3 border-t border-white/10 space-y-2 shrink-0">
          {!sidebarCollapsed && (
            <div className="px-2.5 py-2 rounded-xl bg-white/5 border border-white/10">
              <p className="text-[11px] font-bold text-white truncate">{user?.name || "Warehouse Staff"}</p>
              <p className="text-[10px] text-white/55 truncate">{user?.role}</p>
            </div>
          )}
          <Link
            href="/"
            title="Storefront"
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-white/70 hover:text-white hover:bg-white/10 transition-colors ${
              sidebarCollapsed ? "justify-center" : ""
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Storefront</span>}
          </Link>
          <button
            type="button"
            onClick={logout}
            title="Sign Out"
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 text-white hover:bg-[#DC2626] transition-colors cursor-pointer ${
              sidebarCollapsed ? "justify-center" : ""
            }`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Independent Scrollable Right Column */}
      <div className="flex-1 min-w-0 flex flex-col lg:h-screen lg:overflow-hidden">
        {/* Desktop Glass Top Bar */}
        <header className="hidden lg:flex h-16 shrink-0 ruchi-glass-header px-6 items-center justify-between gap-4 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#DC2626]/10 border border-[#DC2626]/20 text-[10px] font-black uppercase tracking-wider text-[#DC2626]">
              Central WMS
            </span>
            <span className="text-xs font-bold text-[#6B7280] truncate">
              Ruchi Store • Single Central Warehouse Operations
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/warehouse/notifications"
              className="p-2 rounded-xl bg-white/80 border border-[#E5E7EB] text-[#191919] hover:border-[#DC2626]/40 transition-colors"
              title="Warehouse Alerts"
            >
              <Bell className="w-4 h-4" />
            </Link>
            <div className="px-3 py-1.5 rounded-xl bg-white/80 border border-[#E5E7EB] text-xs font-bold text-[#191919]">
              {user?.name || "Staff"} <span className="text-[10px] text-[#DC2626] ml-1">({user?.role?.replace("WAREHOUSE_", "")})</span>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
