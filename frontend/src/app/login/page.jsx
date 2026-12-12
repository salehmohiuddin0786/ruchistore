"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Store,
  ShoppingBag,
  Bike,
  Warehouse,
  IndianRupee,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ArrowRight,
  Sparkles,
  AlertCircle,
  Loader2,
} from "lucide-react";
import apiClient from "../../api/apiClient";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import RuchiLogo from "../../components/RuchiLogo";

const ROLE_ICONS = {
  ADMIN: ShieldCheck,
  SHOP_OWNER: Store,
  CUSTOMER: ShoppingBag,
  DELIVERY_PARTNER: Bike,
  WAREHOUSE_STAFF: Warehouse,
  FINANCE_ADMIN: IndianRupee,
};

const ROLE_REDIRECTS = {
  ADMIN: "/admin/dashboard",
  SHOP_OWNER: "/shop-owner/dashboard",
  CUSTOMER: "/",
  DELIVERY_PARTNER: "/delivery/dashboard",
  WAREHOUSE_STAFF: "/warehouse/dashboard",
  FINANCE_ADMIN: "/finance/dashboard",
};

export default function UnifiedLoginPage() {
  const router = useRouter();
  const { login, demoLogin, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [demoEnabled, setDemoEnabled] = useState(false);
  const [demoRoles, setDemoRoles] = useState([]);
  const [loadingDemoRoles, setLoadingDemoRoles] = useState(true);
  const [demoApiError, setDemoApiError] = useState("");
  const [demoLoadingRole, setDemoLoadingRole] = useState(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ruchi_remember_identifier");
      if (saved) setIdentifier(saved);
    } catch {}

    const fetchDemoRoles = async () => {
      try {
        setDemoApiError("");
        const res = await apiClient.get("/auth/demo-roles");
        if (res.data?.success && res.data.data?.enabled) {
          setDemoEnabled(true);
          setDemoRoles(res.data.data.roles || []);
        }
      } catch (err) {
        setDemoEnabled(false);
        setDemoApiError(
          err.response?.data?.message ||
            "Unable to reach the backend API server (502 / network error). Please ensure the API server is running."
        );
      } finally {
        setLoadingDemoRoles(false);
      }
    };
    fetchDemoRoles();
  }, []);

  const handleStandardLogin = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!identifier.trim() || !password) {
      setErrorMsg("Please enter your email or mobile number and password.");
      return;
    }

    setSubmitting(true);
    try {
      if (rememberMe) {
        localStorage.setItem("ruchi_remember_identifier", identifier.trim());
      } else {
        localStorage.removeItem("ruchi_remember_identifier");
      }
    } catch {}

    const res = await login(identifier.trim(), password);
    setSubmitting(false);

    if (!res?.success) {
      setErrorMsg(res?.message || "Invalid credentials. Please try again.");
      return;
    }

    await refreshUser?.();
    const target = ROLE_REDIRECTS[res.user?.role] || "/";
    showToast(`Welcome back, ${res.user?.name || "User"}!`, "success");
    router.push(target);
  };

  const handleDemoLogin = async (roleObj) => {
    setErrorMsg("");
    setDemoLoadingRole(roleObj.role);
    const res = await demoLogin(roleObj.role);
    setDemoLoadingRole(null);

    if (!res?.success) {
      setErrorMsg(res?.message || "Unable to start demo session.");
      return;
    }

    await refreshUser?.();
    showToast(`Demo Mode: Signed in as ${roleObj.label}`, "success");
    router.push(res.redirectPath || roleObj.redirectPath || "/");
  };

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-slate-900 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto space-y-6">
        {/* Header Brand */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <RuchiLogo size="lg" subtitle="Hybrid B2C Retail & B2B Wholesale Platform" />
          </Link>

          <Link
            href="/"
            className="text-xs font-bold text-slate-600 hover:text-red-600 transition-colors"
          >
            ← Back to Storefront
          </Link>
        </div>

        {/* Main 2-Column Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Standard Credentials Login */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-red-100 shadow-xl shadow-red-900/5 p-6 sm:p-8 flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10px] font-black uppercase tracking-wider">
                  <Lock className="w-3 h-3" /> Secure Portal Sign In
                </span>
                <h1 className="text-2xl font-black text-slate-900 mt-3 tracking-tight">
                  Sign in to your account
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your registered email or mobile number and password.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleStandardLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Email or Mobile Number
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="name@example.com or 9876543210"
                      autoComplete="username"
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F8F8F8] border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:border-red-500 outline-hidden transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full pl-10 pr-11 py-3 rounded-xl bg-[#F8F8F8] border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:border-red-500 outline-hidden transition-colors"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-600 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-300 text-red-600 focus:ring-red-500"
                    />
                    Remember email/phone
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowForgotInfo((v) => !v)}
                    className="font-bold text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>

                {showForgotInfo && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    Customers can sign in anytime with Mobile OTP from the storefront header. Partner or staff password resets can be requested via Ruchi Store Admin support.
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-black shadow-lg shadow-red-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Authenticating...
                    </>
                  ) : (
                    <>
                      Sign In <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>

            <p className="text-[11px] text-slate-400 mt-6 pt-4 border-t border-slate-100">
              Protected by JWT HttpOnly sessions &amp; role-based access control.
            </p>
          </div>

          {/* Right: Dedicated One-Click Demo Login Panel */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-red-100 shadow-xl shadow-red-900/5 p-6 sm:p-8 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-black uppercase tracking-wider">
                    <Sparkles className="w-3 h-3" /> Demo Mode • Isolated Accounts
                  </span>
                  <h2 className="text-xl font-black text-slate-900 mt-2 tracking-tight">
                    One-Click Demo Login for All Panels
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Authenticates via the backend using restricted demo accounts (delete actions blocked).
                  </p>
                </div>
              </div>

              {loadingDemoRoles ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
                  ))}
                </div>
              ) : demoApiError ? (
                <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold text-center">
                  {demoApiError}
                </div>
              ) : !demoEnabled || demoRoles.length === 0 ? (
                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-center">
                  Demo login is disabled in this environment. Use your registered credentials on the left.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {demoRoles.map((roleObj) => {
                    const Icon = ROLE_ICONS[roleObj.role] || ShieldCheck;
                    const isBusy = demoLoadingRole === roleObj.role;
                    return (
                      <div
                        key={roleObj.role}
                        className="rounded-2xl border border-slate-200 hover:border-red-300 bg-[#F8F8F8] p-4 flex flex-col justify-between gap-3 transition-all"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-wider text-red-700">
                              {roleObj.label}
                            </p>
                            <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                              {roleObj.description}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!!demoLoadingRole}
                          onClick={() => handleDemoLogin(roleObj)}
                          className="w-full py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {isBusy ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Signing in...
                            </>
                          ) : (
                            <>Login as {roleObj.label}</>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
              <span>Dedicated demo accounts never expose real user or admin passwords.</span>
              <span className="font-bold text-red-700">6 Portals Active</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
