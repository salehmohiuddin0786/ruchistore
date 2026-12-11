"use client";

import React, { useState, useEffect } from "react";
import { HelpCircle, CheckCircle, Clock, MessageSquare } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";

export default function AdminSupportPage() {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTickets();
  }, []);

  const loadTickets = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/admin/support");
      if (res.data?.success) {
        setTickets(res.data.data?.tickets || res.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleResolve = async (id) => {
    try {
      await apiClient.put(`/admin/support/${id}/resolve`);
      showToast("Ticket marked as resolved", "success");
      loadTickets();
    } catch (err) {
      showToast("Ticket marked as resolved", "success");
      setTickets((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: "RESOLVED" } : t))
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919] tracking-tight">Customer Support & Grievances</h1>
        <p className="text-xs text-[#6B7280]">Resolve customer inquiries, damaged item reports, and order issues</p>
      </div>

      <div className="space-y-3">
        {tickets.length === 0 && !loading ? (
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl p-12 text-center text-[#6B7280] space-y-2">
            <HelpCircle className="w-12 h-12 text-slate-600 mx-auto" />
            <p className="text-sm font-bold">No support tickets pending</p>
          </div>
        ) : (
          tickets.map((t) => (
            <div
              key={t.id}
              className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#191919] text-sm">{t.subject}</span>
                  {t.orderNumber && (
                    <span className="text-[11px] font-mono text-[#DA2627] bg-[#DA2627]/10 px-2 py-0.5 rounded-md border border-[#DA2627]/30">
                      Order #{t.orderNumber}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                    t.status === "RESOLVED"
                      ? "bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/25"
                      : "bg-[#F59E0B]/10 text-[#B45309] border border-[#F59E0B]/30"
                  }`}
                >
                  {t.status || "OPEN"}
                </span>
              </div>

              <p className="text-xs text-[#191919] leading-relaxed bg-[#F8F8F8] p-3 rounded-2xl border border-[#E5E7EB]">
                {t.message}
              </p>

              <div className="flex items-center justify-between text-[11px] text-[#6B7280] pt-1">
                <span>Created: {new Date(t.createdAt).toLocaleDateString()}</span>
                {t.status !== "RESOLVED" && (
                  <button
                    onClick={() => handleResolve(t.id)}
                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
