"use client";

import React, { useEffect, useState } from "react";
import { Landmark, CreditCard, Edit3, X } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, EmptyState, ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceSettlementsPage() {
  const { showToast } = useToast();
  const [settlements, setSettlements] = useState([]);
  const [creditAccounts, setCreditAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [creditForm, setCreditForm] = useState({ shopId: "", shopName: "", creditLimit: "", paymentTermsDays: 15, isApproved: true });

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [sRes, cRes] = await Promise.all([apiClient.get("/settlements"), apiClient.get("/settlements/credit-accounts")]);
      setSettlements(sRes.data?.data?.settlements || []);
      setCreditAccounts(cRes.data?.data?.creditAccounts || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load settlements & credit accounts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const approvePayout = async (id) => {
    try {
      await apiClient.post(`/settlements/${id}/approve`);
      showToast("Settlement approved", "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Approval failed", "error");
    }
  };

  const saveCredit = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/settlements/credit-accounts/${creditForm.shopId}`, {
        creditLimit: Number(creditForm.creditLimit),
        paymentTermsDays: Number(creditForm.paymentTermsDays),
        isApproved: Boolean(creditForm.isApproved),
      });
      showToast("Credit limit updated", "success");
      setCreditModalOpen(false);
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Update failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Shop Settlements &amp; B2B Credit</h1>
        <p className="text-xs text-[#6B7280]">Approve merchant payout requests and configure wholesale credit lines</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB]"><h2 className="text-sm font-black">Shop Payout Requests</h2></div>
        {loading ? (
          <div className="p-6 text-xs text-[#6B7280] text-center">Loading...</div>
        ) : settlements.length === 0 ? (
          <EmptyState icon={Landmark} title="No Settlement Requests" description="Pending shop payout requests appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr><th className="p-3">Ref</th><th className="p-3">Shop</th><th className="p-3">Method</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {settlements.map((s) => (
                  <tr key={s.id}>
                    <td className="p-3 font-mono font-bold">{s.reference_id}</td>
                    <td className="p-3">{s.shop?.name || `Shop #${s.shop_id}`}</td>
                    <td className="p-3 text-[#6B7280]">{s.payout_method}</td>
                    <td className="p-3 font-black">₹{Number(s.amount).toFixed(2)}</td>
                    <td className="p-3"><StatusBadge status={s.status} /></td>
                    <td className="p-3 text-right">
                      {s.status === "PROCESSING" && <button type="button" onClick={() => approvePayout(s.id)} className="px-3 py-1 rounded-lg bg-[#16A34A] text-white font-bold cursor-pointer">Approve</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB]"><h2 className="text-sm font-black">B2B Credit Accounts</h2></div>
        {creditAccounts.length === 0 ? (
          <EmptyState icon={CreditCard} title="No Credit Accounts" description="Shop wholesale credit accounts appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                <tr><th className="p-3">Shop</th><th className="p-3">Limit</th><th className="p-3">Used</th><th className="p-3">Terms</th><th className="p-3">Status</th><th className="p-3 text-right">Edit</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {creditAccounts.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-bold">{c.shop?.name || `Shop #${c.shop_id}`}</td>
                    <td className="p-3">₹{Number(c.credit_limit).toFixed(2)}</td>
                    <td className="p-3 font-bold text-[#DC2626]">₹{Number(c.used_balance).toFixed(2)}</td>
                    <td className="p-3">{c.payment_terms_days} days</td>
                    <td className="p-3"><StatusBadge status={c.is_approved ? "APPROVED" : "PENDING"} /></td>
                    <td className="p-3 text-right">
                      <button type="button" onClick={() => { setCreditForm({ shopId: c.shop_id, shopName: c.shop?.name || `Shop #${c.shop_id}`, creditLimit: String(c.credit_limit), paymentTermsDays: c.payment_terms_days, isApproved: Boolean(c.is_approved) }); setCreditModalOpen(true); }} className="px-3 py-1 rounded-lg bg-[#F8F8F8] border border-[#191919]/20 font-bold inline-flex items-center gap-1 cursor-pointer">
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {creditModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#191919]/65 flex items-center justify-center p-4">
          <div className="bg-white border border-[#191919]/20 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#191919] to-[#DC2626] text-white px-5 py-4 flex items-center justify-between">
              <span className="text-sm font-black">Edit Credit: {creditForm.shopName}</span>
              <button type="button" onClick={() => setCreditModalOpen(false)} className="p-1 text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={saveCredit} className="p-5 space-y-3 text-xs">
              <div><label className="block font-bold mb-1">Credit Limit (₹)</label><input type="number" required value={creditForm.creditLimit} onChange={(e) => setCreditForm({ ...creditForm, creditLimit: e.target.value })} className="w-full px-3 py-2 rounded-xl font-bold" /></div>
              <div><label className="block font-bold mb-1">Terms (Days)</label><input type="number" required value={creditForm.paymentTermsDays} onChange={(e) => setCreditForm({ ...creditForm, paymentTermsDays: e.target.value })} className="w-full px-3 py-2 rounded-xl" /></div>
              <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={creditForm.isApproved} onChange={(e) => setCreditForm({ ...creditForm, isApproved: e.target.checked })} /> Approved</label>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#DC2626] text-white font-extrabold cursor-pointer">Save Credit Terms</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
