"use client";

import React, { useState, useEffect } from "react";
import { CreditCard, IndianRupee, ShieldCheck } from "lucide-react";
import apiClient from "../../../api/apiClient";

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPayments();
  }, []);

  const loadPayments = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/admin/payments");
      if (res.data?.success) {
        setPayments(res.data.data?.payments || res.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919] tracking-tight">Payments & Transactions</h1>
        <p className="text-xs text-[#6B7280]">All customer checkout transactions (COD and Razorpay)</p>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 bg-[#F8F8F8] rounded-xl animate-pulse" />
            ))}
          </div>
        ) : payments.length === 0 ? (
          <div className="text-center py-20 p-8 space-y-2 text-[#6B7280]">
            <CreditCard className="w-12 h-12 text-slate-600 mx-auto" />
            <p className="text-sm font-bold">No payment records yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#191919]">
              <thead className="bg-[#F8F8F8] text-[#6B7280] uppercase tracking-wider font-bold">
                <tr>
                  <th className="py-3.5 px-4">Transaction ID</th>
                  <th className="py-3.5 px-4">Order ID</th>
                  <th className="py-3.5 px-4">Method</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8F8F8] transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#191919]">
                      #{p.transactionId || p.id}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#6B7280]">
                      #{p.orderId}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#191919]">
                      {p.paymentMethod}
                    </td>
                    <td className="py-3 px-4 font-black text-[#191919]">
                      ₹{p.amount}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        p.status === "SUCCESS"
                          ? "bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/25"
                          : "bg-[#F59E0B]/10 text-[#B45309] border border-[#F59E0B]/30"
                      }`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#6B7280]">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
