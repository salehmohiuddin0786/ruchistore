"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeftRight, Plus, RefreshCw, Clock, Truck, CheckCircle2 } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import {
  PageHeader,
  StatCard,
  Card,
  StatusBadge,
  EmptyState,
  ErrorBanner,
  SkeletonTable,
  Button,
} from "../../../components/portal/PortalUI";

export default function ShopOwnerTransfersPage() {
  const { showToast } = useToast();
  const [transfers, setTransfers] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [selectedProdId, setSelectedProdId] = useState("");
  const [qty, setQty] = useState("10");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [trRes, catRes] = await Promise.all([
        apiClient.get("/stock-transfers"),
        apiClient.get("/wholesale/products").catch(() => null),
      ]);
      setTransfers(trRes.data?.data?.transfers || []);
      const prods = catRes?.data?.data?.products || [];
      setCatalog(prods);
      if (prods[0]?.id && !selectedProdId) setSelectedProdId(String(prods[0].id));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load stock transfers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRequest = async (e) => {
    e.preventDefault();
    if (!selectedProdId || Number(qty) <= 0) return;
    try {
      setSubmitting(true);
      await apiClient.post("/stock-transfers", {
        items: [{ productId: Number(selectedProdId), quantity: Number(qty) }],
        notes,
      });
      showToast("Stock transfer request submitted to Central Warehouse", "success");
      setNotes("");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to submit request", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = transfers.filter((t) => ["PENDING", "APPROVED"].includes(t.status)).length;
  const inTransitCount = transfers.filter((t) => ["DISPATCHED", "IN_TRANSIT", "ARRIVED"].includes(t.status)).length;
  const deliveredCount = transfers.filter((t) => ["DELIVERED", "PARTIALLY_DELIVERED", "COMPLETED"].includes(t.status)).length;

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Warehouse Sync"
        title="Warehouse Stock Transfers & Incoming Deliveries"
        subtitle="Request stock from Ruchi Central Warehouse; shop inventory updates automatically upon confirmed delivery"
        actions={
          <Button variant="secondary" onClick={load} loading={loading}>
            <RefreshCw className="w-4 h-4" /> Refresh
          </Button>
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Transfers" value={transfers.length} subtitle="All stock requests" icon={ArrowLeftRight} tone="slate" />
        <StatCard title="Pending / Approved" value={pendingCount} subtitle="Awaiting dispatch" icon={Clock} tone="amber" />
        <StatCard title="In Transit" value={inTransitCount} subtitle="On the way to your shop" icon={Truck} tone="blue" />
        <StatCard title="Delivered & Synced" value={deliveredCount} subtitle="Credited to inventory" icon={CheckCircle2} tone="emerald" />
      </div>

      <Card title="New Stock Transfer Request" subtitle="Select a central warehouse product and quantity">
        <form onSubmit={handleRequest} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs">
          <div className="sm:col-span-2">
            <label className="block font-bold text-[#191919] mb-1">Warehouse Product</label>
            <select
              value={selectedProdId}
              onChange={(e) => setSelectedProdId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl"
            >
              {catalog.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (WH Avail: {p.warehouse_available_qty ?? 0})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-[#191919] mb-1">Quantity</label>
            <input
              type="number"
              min="1"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-[#191919] mb-1">Notes (optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Urgent restock..."
              className="w-full px-3 py-2.5 rounded-xl"
            />
          </div>
          <Button type="submit" variant="primary" loading={submitting} className="w-full">
            <Plus className="w-4 h-4" /> Request Stock
          </Button>
        </form>
      </Card>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : (
        <Card title="Transfer History & Delivery Status" bodyClassName="p-0">
          {transfers.length === 0 ? (
            <EmptyState
              icon={ArrowLeftRight}
              title="No Stock Transfers Yet"
              description="Submit a warehouse stock transfer request above."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[640px]">
                <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                  <tr>
                    <th className="py-3.5 px-4">Transfer #</th>
                    <th className="py-3.5 px-4">Items</th>
                    <th className="py-3.5 px-4">Dispatch / Receipt Ref</th>
                    <th className="py-3.5 px-4">Request Status</th>
                    <th className="py-3.5 px-4">Delivery Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {transfers.map((t) => (
                    <tr key={t.id} className="hover:bg-[#F8F8F8] transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#191919]">
                        {t.transfer_number}
                      </td>
                      <td className="py-3.5 px-4 text-[#191919]">
                        {(t.items || [])
                          .map((i) => `${i.product_name} (${i.delivered_qty || i.dispatched_qty || i.requested_qty})`)
                          .join(", ")}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#6B7280]">
                        {t.dispatch_reference || "-"} {t.receipt_reference ? `→ ${t.receipt_reference}` : ""}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={t.delivery_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
