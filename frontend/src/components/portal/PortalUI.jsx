"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  RefreshCw,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  LogOut,
  ArrowLeft,
  Bell,
  ChevronRight as CrumbChevron,
  Loader2,
} from "lucide-react";
import RuchiLogo from "../RuchiLogo";

const TONE_MAP = {
  red: "border-[#DC2626]/20 bg-white/90 text-[#DC2626]",
  emerald: "border-[#16A34A]/25 bg-white/90 text-[#16A34A]",
  amber: "border-[#F59E0B]/30 bg-white/90 text-[#B45309]",
  blue: "border-[#2563EB]/25 bg-white/90 text-[#2563EB]",
  slate: "border-[#E5E7EB] bg-white/90 text-[#6B7280]",
};

export function StatCard({ title, value, subtitle, icon: Icon, tone = "slate", href, trend }) {
  const cls = TONE_MAP[tone] || TONE_MAP.slate;
  const content = (
    <div
      className={`rounded-2xl p-4 sm:p-5 border backdrop-blur-md ${cls} shadow-[0_6px_22px_-12px_rgba(25,25,25,0.09)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-12px_rgba(25,25,25,0.14)]`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-black uppercase tracking-wider opacity-90 truncate">
          {title}
        </span>
        {Icon && (
          <div className="w-9 h-9 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4 opacity-90" />
          </div>
        )}
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="text-xl sm:text-2xl font-black text-[#191919] truncate">{value}</p>
        {trend && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F8F8F8] text-[#191919] border border-[#E5E7EB] shrink-0">
            {trend}
          </span>
        )}
      </div>
      {subtitle && (
        <p className="text-[11px] text-[#6B7280] mt-1 font-medium truncate">{subtitle}</p>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block focus:outline-none">
        {content}
      </Link>
    );
  }
  return content;
}

export function StatusBadge({ status }) {
  const s = String(status || "").toUpperCase();
  let cls = "bg-[#F8F8F8] text-[#6B7280] border-[#E5E7EB]";
  if (
    ["COMPLETED", "DELIVERED", "PAID", "APPROVED", "COLLECTED", "ACTIVE", "VERIFIED", "OPEN", "SUCCESS"].includes(s)
  ) {
    cls = "bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/25";
  } else if (
    ["IN_TRANSIT", "OUT_FOR_DELIVERY", "SHIPPED", "READY_FOR_DISPATCH", "READY_FOR_PICKUP", "DISPATCHED", "CONFIRMED", "ARRIVED", "PICKED_UP"].includes(s)
  ) {
    cls = "bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/25";
  } else if (
    ["SUBMITTED", "PROCESSING", "PENDING", "UNDER_REVIEW", "PICKING", "PACKED", "PACKING", "PARTIALLY_DELIVERED", "PARTIALLY_FULFILLED", "LOW_STOCK"].includes(s)
  ) {
    cls = "bg-[#F59E0B]/10 text-[#B45309] border-[#F59E0B]/30";
  } else if (
    ["CANCELLED", "FAILED", "FAILED_DELIVERY", "REJECTED", "RETURNED", "RETURN_REQUESTED", "BLOCKED", "CLOSED", "OUT_OF_STOCK", "EXPIRED"].includes(s)
  ) {
    cls = "bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/25";
  }
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wide whitespace-nowrap ${cls}`}
    >
      {(s || "UNKNOWN").replace(/_/g, " ")}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="p-8 sm:p-12 text-center space-y-3 bg-white rounded-2xl border border-[#E5E7EB]/80">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] flex items-center justify-center mx-auto">
          <Icon className="w-6 h-6 text-[#6B7280]" />
        </div>
      )}
      <div className="space-y-1">
        <p className="text-sm font-bold text-[#191919]">{title}</p>
        {description && (
          <p className="text-xs text-[#6B7280] max-w-sm mx-auto leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="p-4 rounded-2xl bg-[#DC2626]/5 border border-[#DC2626]/25 text-[#DC2626] text-xs font-semibold flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span className="break-words">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 rounded-xl bg-white border border-[#DC2626]/25 text-[#DC2626] font-bold flex items-center gap-1.5 hover:bg-[#DC2626]/5 transition cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      )}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  type = "button",
  ...props
}) {
  const variants = {
    primary: "bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-sm shadow-[#DC2626]/20 border border-transparent",
    dark: "bg-[#191919] hover:bg-black text-white shadow-sm border border-transparent",
    secondary: "bg-white hover:bg-[#F8F8F8] text-[#191919] border border-[#E5E7EB] shadow-xs",
    ghost: "bg-transparent hover:bg-[#F8F8F8] text-[#6B7280] hover:text-[#191919] border border-transparent",
    danger: "bg-[#DC2626]/10 hover:bg-[#DC2626]/15 text-[#DC2626] border border-[#DC2626]/25",
    success: "bg-[#16A34A] hover:bg-[#15803D] text-white shadow-sm border border-transparent",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs rounded-xl min-h-[34px]",
    md: "px-4 py-2 text-xs sm:text-sm rounded-xl min-h-[40px]",
    lg: "px-5 py-2.5 text-sm rounded-2xl min-h-[44px]",
  };
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-bold transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export function Card({ title, subtitle, action, children, glass = false, className = "", bodyClassName = "" }) {
  return (
    <section
      className={`${
        glass
          ? "ruchi-glass-card"
          : "bg-white border border-[#E5E7EB] shadow-[0_6px_24px_-14px_rgba(25,25,25,0.08)]"
      } rounded-2xl overflow-hidden ${className}`}
    >
      {(title || action) && (
        <div className="px-4 sm:px-6 py-4 border-b border-[#E5E7EB]/80 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-sm sm:text-base font-black text-[#191919] truncate">{title}</h2>}
            {subtitle && <p className="text-xs text-[#6B7280] mt-0.5 truncate">{subtitle}</p>}
          </div>
          {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
        </div>
      )}
      <div className={bodyClassName || "p-4 sm:p-6"}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, badge, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
      <div className="min-w-0 space-y-1">
        {badge && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DC2626]/10 text-[#DC2626] text-[10px] font-black uppercase tracking-wider">
            {badge}
          </span>
        )}
        <h1 className="text-xl sm:text-2xl font-black text-[#191919] tracking-tight truncate">
          {title}
        </h1>
        {subtitle && <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

export function SkeletonCard({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl p-5 bg-white border border-[#E5E7EB] space-y-3 animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 bg-[#E5E7EB] rounded" />
            <div className="h-8 w-8 bg-[#F8F8F8] rounded-xl" />
          </div>
          <div className="h-7 w-28 bg-[#E5E7EB] rounded" />
          <div className="h-2.5 w-36 bg-[#F8F8F8] rounded" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }) {
  return (
    <div className="rounded-2xl bg-white border border-[#E5E7EB] p-4 sm:p-6 space-y-3 animate-pulse">
      <div className="h-4 w-48 bg-[#E5E7EB] rounded mb-4" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-11 w-full bg-[#F8F8F8] rounded-xl" />
      ))}
    </div>
  );
}

export function Pagination({ page = 1, totalPages = 1, totalItems, onPageChange }) {
  if (totalPages <= 1 && !totalItems) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E7EB] text-xs">
      <span className="text-[#6B7280] font-medium">
        Page <strong className="text-[#191919]">{page}</strong> of{" "}
        <strong className="text-[#191919]">{Math.max(1, totalPages)}</strong>
        {typeof totalItems === "number" ? ` (${totalItems} total)` : ""}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange?.(page - 1)}
          className="px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] font-bold text-[#191919] hover:bg-[#F8F8F8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange?.(page + 1)}
          className="px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] font-bold text-[#191919] hover:bg-[#F8F8F8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1"
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, maxWidth = "max-w-lg" }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${maxWidth} bg-white rounded-t-3xl sm:rounded-3xl border border-[#E5E7EB] shadow-2xl max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-black text-[#191919] truncate">{title}</h3>
            {subtitle && <p className="text-xs text-[#6B7280] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#F8F8F8] hover:bg-[#E5E7EB]/60 flex items-center justify-center text-[#191919] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-4 border-t border-[#E5E7EB] bg-[#F8F8F8]/70 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function MiniBarChart({ data = [], height = 140, barColor = "#DC2626", valuePrefix = "" }) {
  if (!data || data.length === 0) {
    return <p className="text-xs text-[#6B7280] py-8 text-center">No chart data available</p>;
  }
  const maxVal = Math.max(...data.map((d) => Number(d.value || 0)), 1);
  return (
    <div className="w-full overflow-x-auto">
      <div className="flex items-end gap-2 sm:gap-3 min-w-[260px]" style={{ height }}>
        {data.map((item, idx) => {
          const val = Number(item.value || 0);
          const pct = Math.max(6, Math.round((val / maxVal) * 100));
          return (
            <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group min-w-[28px]">
              <span className="text-[10px] font-bold text-[#191919] opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                {valuePrefix}
                {val.toLocaleString("en-IN")}
              </span>
              <div className="w-full flex items-end justify-center flex-1">
                <div
                  className="w-full max-w-[36px] rounded-t-lg transition-all duration-300 group-hover:opacity-85"
                  style={{ height: `${pct}%`, backgroundColor: item.color || barColor }}
                  title={`${item.label}: ${valuePrefix}${val.toLocaleString("en-IN")}`}
                />
              </div>
              <span className="text-[10px] font-semibold text-[#6B7280] truncate max-w-full">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Breadcrumbs({ rootLabel = "Portal", rootHref = "/" }) {
  const pathname = usePathname() || "/";
  const segments = pathname.split("/").filter(Boolean);
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#6B7280] overflow-x-auto whitespace-nowrap">
      <Link href={rootHref} className="font-semibold hover:text-[#DC2626] transition-colors">
        {rootLabel}
      </Link>
      {segments.slice(1).map((seg, i) => {
        const href = "/" + segments.slice(0, i + 2).join("/");
        const label = seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        const isLast = i === segments.length - 2;
        return (
          <React.Fragment key={href}>
            <CrumbChevron className="w-3.5 h-3.5 text-[#6B7280]/60 shrink-0" />
            {isLast ? (
              <span className="font-bold text-[#191919] truncate">{label}</span>
            ) : (
              <Link href={href} className="font-semibold hover:text-[#DC2626] transition-colors">
                {label}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

/**
 * Shared responsive portal layout shell:
 * - Fixed 100vh collapsible Charcoal (#191919) sidebar on desktop with independent scroll
 * - Slide-over drawer on mobile/tablet
 * - Sticky frosted-glass header with breadcrumbs, notifications link, and profile badge
 * - Independent scrollable main content on #F8F8F8
 */
export function PortalShell({
  portalName,
  portalSubtitle,
  portalClass = "",
  rootHref = "/",
  navSections = [],
  user,
  onLogout,
  notificationsHref,
  headerExtra,
  sidebarHeaderExtra,
  children,
}) {
  const pathname = usePathname() || "";
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const SidebarInner = ({ isMobile = false }) => (
    <div className="flex flex-col h-full bg-[#191919] text-white select-none">
      {/* Brand header */}
      <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        {!collapsed || isMobile ? (
          <div className="min-w-0">
            <RuchiLogo size="sm" subtitle={portalSubtitle || portalName} dark />
          </div>
        ) : (
          <div className="w-9 h-9 rounded-xl bg-[#DC2626] flex items-center justify-center font-black text-white mx-auto">
            R
          </div>
        )}
        {isMobile ? (
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((v) => !v)}
            className="hidden lg:flex w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 items-center justify-center text-white/80 hover:text-white cursor-pointer shrink-0"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {sidebarHeaderExtra && (!collapsed || isMobile) && (
        <div className="px-4 py-3 border-b border-white/10 shrink-0">{sidebarHeaderExtra}</div>
      )}

      {/* Scrollable navigation */}
      <nav aria-label={`${portalName} navigation`} className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navSections.map((section, sIdx) => (
          <div key={sIdx} className="space-y-1">
            {section.title && (!collapsed || isMobile) && (
              <p className="px-3 text-[10px] font-black uppercase tracking-widest text-white/40 mb-2">
                {section.title}
              </p>
            )}
            {section.links.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== rootHref && pathname.startsWith(item.href + "/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed && !isMobile ? item.label : undefined}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 ${
                    isActive
                      ? "bg-[#DC2626] text-white shadow-md shadow-[#DC2626]/25"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {Icon && <Icon className="w-4 h-4 shrink-0" />}
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (!collapsed || isMobile) && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                        isActive ? "bg-white text-[#DC2626]" : "bg-[#DC2626] text-white"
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

      {/* Footer / User */}
      <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
        {(!collapsed || isMobile) && user && (
          <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <p className="text-xs font-bold text-white truncate">{user.name || portalName}</p>
            <p className="text-[10px] text-white/50 truncate">{user.email || user.role}</p>
          </div>
        )}
        <div className="flex items-center gap-2">
          <Link
            href="/"
            title="Storefront"
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white/80 hover:text-white transition"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            {(!collapsed || isMobile) && <span>Storefront</span>}
          </Link>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#DC2626]/20 hover:bg-[#DC2626] text-xs font-bold text-white transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              {(!collapsed || isMobile) && <span>Logout</span>}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className={`h-screen w-full overflow-hidden flex bg-[#F8F8F8] text-[#191919] ${portalClass}`}>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:block h-screen shrink-0 transition-all duration-200 border-r border-white/10 ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <SidebarInner />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-black/50 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="w-72 max-w-[85vw] h-full shadow-2xl">
            <SidebarInner isMobile />
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Sticky Top Header */}
        <header className="ruchi-glass-header px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shrink-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden w-10 h-10 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[#191919] hover:bg-[#F8F8F8] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <Breadcrumbs rootLabel={portalName} rootHref={rootHref} />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {headerExtra}
            {notificationsHref && (
              <Link
                href={notificationsHref}
                aria-label="Notifications"
                className="w-9 h-9 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[#191919] hover:border-[#DC2626] hover:text-[#DC2626] transition"
              >
                <Bell className="w-4 h-4" />
              </Link>
            )}
            {user && (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB]">
                <div className="w-6 h-6 rounded-full bg-[#DC2626] text-white text-[10px] font-black flex items-center justify-center">
                  {(user.name || "R").slice(0, 1).toUpperCase()}
                </div>
                <span className="text-xs font-bold text-[#191919] max-w-[120px] truncate">
                  {user.name}
                </span>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <div className="max-w-[1600px] mx-auto w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
