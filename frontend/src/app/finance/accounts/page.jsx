"use client";

import React, { useEffect, useState } from "react";
import { Wallet, ArrowLeftRight, Plus } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceAccountsPage() {
  const { showToast } = useToast();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [accForm, setAccForm] = useState({ name: "", accountType: "BANK", maskedIdentifier: "", openingBalance: "0" });
  const [trfForm, setTrfForm] = useState({ sourceAccountId: "", destinationAccountId: "", amount: "", referenceNumber: "", description: "" });

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/finance-erp/accounts");
      const list = res.data?.data?.accounts || [];
      setAccounts(list);
      if (list.length >= 2 && !trfForm.sourceAccountId) {
        setTrfForm((f) => ({ ...f, sourceAccountId: String(list[0].id), destinationAccountId: String(list[1].id) }));
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load cash & bank accounts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post("/finance-erp/accounts", accForm);
      showToast("Account created", "success");
      setAccForm({ name: "", accountType: "BANK", maskedIdentifier: "", openingBalance: "0" });
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to create account", "error");
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post("/finance-erp/accounts/transfer", trfForm);
      showToast(res.data?.message || "Internal transfer completed", "success");
      setTrfForm((f) => ({ ...f, amount: "", referenceNumber: "", description: "" }));
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Transfer failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Cash, Bank &amp; UPI Accounts</h1>
        <p className="text-xs text-[#6B7280]">Manage cash registers, masked bank accounts, UPI clearing, and internal transfers (zero P&amp;L impact)</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      {/* Account Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading
          ? Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-28 rounded-2xl ruchi-glass-card animate-pulse" />)
          : accounts.map((a) => (
              <div key={a.id} className="ruchi-glass-card rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#DC2626]/10 text-[#DC2626]">{a.account_type}</span>
                  <Wallet className="w-4 h-4 text-[#6B7280]" />
                </div>
                <p className="text-sm font-black text-[#191919]">{a.name}</p>
                <p className="text-2xl font-black text-[#191919]">₹{Number(a.current_balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</p>
                <p className="text-[11px] font-mono text-[#6B7280]">{a.masked_identifier || "Internal Ledger"}</p>
              </div>
            ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleTransfer} className="ruchi-glass-card rounded-2xl p-5 space-y-3 text-xs">
          <h2 className="text-sm font-black text-[#191919] flex items-center gap-2"><ArrowLeftRight className="w-4 h-4 text-[#DC2626]" /> Internal Account Transfer</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">From Account</label>
              <select value={trfForm.sourceAccountId} onChange={(e) => setTrfForm({ ...trfForm, sourceAccountId: e.target.value })} className="w-full px-3 py-2 rounded-xl">
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} (₹{a.current_balance})</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">To Account</label>
              <select value={trfForm.destinationAccountId} onChange={(e) => setTrfForm({ ...trfForm, destinationAccountId: e.target.value })} className="w-full px-3 py-2 rounded-xl">
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} (₹{a.current_balance})</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Amount (₹) *</label>
              <input type="number" step="0.01" min="1" required value={trfForm.amount} onChange={(e) => setTrfForm({ ...trfForm, amount: e.target.value })} className="w-full px-3 py-2 rounded-xl font-bold" />
            </div>
            <div>
              <label className="block font-bold mb-1">Reference</label>
              <input value={trfForm.referenceNumber} onChange={(e) => setTrfForm({ ...trfForm, referenceNumber: e.target.value })} placeholder="NEFT / Cash Deposit" className="w-full px-3 py-2 rounded-xl" />
            </div>
          </div>
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold cursor-pointer">
            Execute Transfer
          </button>
        </form>

        <form onSubmit={handleCreateAccount} className="ruchi-glass-card rounded-2xl p-5 space-y-3 text-xs">
          <h2 className="text-sm font-black text-[#191919] flex items-center gap-2"><Plus className="w-4 h-4 text-[#DC2626]" /> Add Financial Account</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Account Name *" value={accForm.name} onChange={(e) => setAccForm({ ...accForm, name: e.target.value })} className="px-3 py-2 rounded-xl" />
            <select value={accForm.accountType} onChange={(e) => setAccForm({ ...accForm, accountType: e.target.value })} className="px-3 py-2 rounded-xl">
              <option value="CASH">Cash</option>
              <option value="BANK">Bank</option>
              <option value="UPI">UPI</option>
              <option value="PAYMENT_GATEWAY">Payment Gateway</option>
            </select>
            <input placeholder="Masked ID (e.g. SBI •••• 9912)" value={accForm.maskedIdentifier} onChange={(e) => setAccForm({ ...accForm, maskedIdentifier: e.target.value })} className="px-3 py-2 rounded-xl font-mono" />
            <input type="number" step="0.01" min="0" placeholder="Opening Balance (₹)" value={accForm.openingBalance} onChange={(e) => setAccForm({ ...accForm, openingBalance: e.target.value })} className="px-3 py-2 rounded-xl font-bold" />
          </div>
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#191919] text-white font-extrabold cursor-pointer">
            Create Account
          </button>
        </form>
      </div>
    </div>
  );
}
