"use client";

import React, { useEffect, useState } from "react";
import { Percent, IndianRupee } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { StatCard, ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceTaxPage() {
  const [gst, setGst] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiClient.get("/finance-erp/tax/gst-summary");
      if (res.data?.success) setGst(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load GST summary");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">India GST &amp; Tax Summary</h1>
        <p className="text-xs text-[#6B7280]">Output GST collected on sales vs Input Tax Credit (ITC) from posted transactions</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      {loading || !gst ? (
        <div className="p-8 text-center text-xs font-bold text-[#6B7280]">Calculating GST ledger...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard title="Output GST (Sales)" value={`₹${gst.outputGst.toFixed(2)}`} subtitle="Payable on sales" icon={Percent} tone="red" />
          <StatCard title="Input GST Credit (ITC)" value={`₹${gst.inputGstCredit.toFixed(2)}`} subtitle="Eligible on purchases/expenses" icon={IndianRupee} tone="emerald" />
          <StatCard title="Net GST Liability" value={`₹${gst.netGstLiability.toFixed(2)}`} subtitle={`CGST ₹${gst.cgst.toFixed(2)} • SGST ₹${gst.sgst.toFixed(2)} • IGST ₹${gst.igst.toFixed(2)}`} icon={Percent} tone="blue" />
        </div>
      )}
    </div>
  );
}
