"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShieldCheck,
  LayoutDashboard,
  Users,
  Store,
  Package,
  Layers,
  ShoppingBag,
  Bike,
  Tag,
  CreditCard,
  RotateCcw,
  IndianRupee,
  Star,
  HelpCircle,
  Image,
  Bell,
  BarChart3,
  Settings,
  ArrowLeft,
  Menu,
  X,
  LogOut,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import RuchiLogo from "../../components/RuchiLogo";
import { PortalShell } from "../../components/portal/PortalUI";

export default function AdminLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isAdmin, loading, login, logout } = useAuth();

  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    const res = await login(adminEmail, adminPassword);
    setLoginLoading(false);
    if (!res.success) {
      setLoginError(res.message);
    } else if (res.user.role !== "ADMIN") {
      setLoginError("This account does not have SuperAdmin permissions.");
    }
  };

  const adminNavSections = [
    {
      title: "Core",
      links: [
        { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/admin/orders", label: "All Orders", icon: ShoppingBag },
      ],
    },
    {
      title: "Management",
      links: [
        { href: "/admin/shops", label: "Partner Shops", icon: Store },
        { href: "/admin/delivery-partners", label: "Delivery Fleet", icon: Bike },
        { href: "/admin/users", label: "Users & Customers", icon: Users },
        { href: "/admin/products", label: "Products Catalogue", icon: Package },
        { href: "/admin/categories", label: "Categories", icon: Layers },
      ],
    },
    {
      title: "Finance & Operations",
      links: [
        { href: "/admin/wholesale", label: "B2B Wholesale & P&L", icon: BarChart3 },
        { href: "/admin/payments", label: "Payments & Revenue", icon: CreditCard },
        { href: "/admin/commissions", label: "Store Commissions", icon: IndianRupee },
        { href: "/admin/coupons", label: "Offers & Coupons", icon: Tag },
        { href: "/admin/integration", label: "Integration Health", icon: BarChart3 },
        { href: "/admin/audit-logs", label: "Audit Logs", icon: ShieldCheck },
        { href: "/admin/support", label: "Help Tickets", icon: HelpCircle },
      ],
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#191919] flex flex-col items-center justify-center space-y-3">
        <ShieldCheck className="w-10 h-10 text-[#DA2627] animate-pulse" />
        <p className="text-xs text-[#6B7280] font-bold">Verifying SuperAdmin security permissions...</p>
      </div>
    );
  }

  const isFinanceAllowed =
    user?.role === "FINANCE_ADMIN" &&
    (pathname.startsWith("/admin/wholesale") || pathname.startsWith("/admin/payments"));

  if (!isAuthenticated || (!isAdmin && !isFinanceAllowed)) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#191919] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-center justify-between gap-3">
            <RuchiLogo size="md" subtitle="SuperAdmin Console" />
          </div>

          <div className="bg-[#F8F8F8] border border-[#E5E7EB] rounded-2xl p-4 text-xs space-y-1.5">
            <p className="font-bold text-[#DA2627] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Standard Admin Credentials
            </p>
            <p className="text-[#6B7280] font-mono">Mail: <strong className="text-[#191919]">admin@store</strong></p>
            <p className="text-[#6B7280] font-mono">Pass: <strong className="text-[#191919]">Admin@123</strong></p>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            {loginError && (
              <p className="text-xs font-semibold text-[#DA2627] bg-[#DA2627]/10 p-3 rounded-xl border border-[#DA2627]/25">
                {loginError}
              </p>
            )}

            <div>
              <label className="block text-xs font-bold text-[#6B7280] uppercase tracking-wider mb-1.5">
                Admin Username / Email
              </label>
              <input
                type="text"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-[#191919] font-medium text-sm outline-hidden focus:border-[#DA2627]"
                placeholder="admin@store"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#6B7280] uppercase tracking-wider mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-[#191919] font-medium text-sm outline-hidden focus:border-[#DA2627]"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3.5 rounded-xl bg-[#DA2627] hover:bg-[#B91C1C] text-white font-bold text-sm shadow-lg shadow-[#DA2627]/25 transition-all cursor-pointer disabled:opacity-50"
            >
              {loginLoading ? "Authenticating..." : "Sign In to SuperAdmin"}
            </button>
          </form>

          <div className="pt-2 flex items-center justify-between text-xs">
            <Link href="/" className="text-[#6B7280] hover:text-[#191919] transition-colors inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Storefront
            </Link>
            <Link href="/login" className="text-[#DA2627] font-bold hover:underline">
              One-Click Demo Login →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PortalShell
      portalName="SuperAdmin"
      portalSubtitle="Enterprise Control"
      portalClass="admin-portal"
      rootHref="/admin/dashboard"
      navSections={adminNavSections}
      user={user}
      onLogout={logout}
      headerExtra={
        <Link
          href="/admin/integration"
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/20 text-[11px] font-black"
        >
          <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse" />
          System Healthy
        </Link>
      }
    >
      {children}
      <footer className="mt-12 pt-6 border-t border-[#E5E7EB] text-xs text-[#6B7280] flex flex-col sm:flex-row items-center justify-between gap-3">
        <p>© 2026 Ruchi Store. All rights reserved.</p>
        <div className="flex flex-wrap items-center gap-4 text-center sm:text-right">
          <span>Unit No 203, 2nd Floor Suite No.806, SBR CV Towers, Madhapur, Hyderabad – TG</span>
          <a href="https://digitalcrowdtech.in/#" target="_blank" rel="noreferrer" className="text-[#DC2626] font-bold hover:underline">
            @digitalcrowdtech
          </a>
        </div>
      </footer>
    </PortalShell>
  );
}
