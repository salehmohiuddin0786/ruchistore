"use client";

import React, { useEffect, useState } from "react";
import {
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  History,
  RefreshCw,
} from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { ErrorBanner } from "../../../components/portal/PortalUI";

export default function WarehouseBulkUploadPage() {
  const { showToast } = useToast();
  const [file, setFile] = useState(null);
  const [mode, setMode] = useState("CREATE_NEW");
  const [stockMode, setStockMode] = useState("NONE");
  const [preview, setPreview] = useState(null);
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");

  const loadHistory = async () => {
    try {
      const res = await apiClient.get("/warehouse/excel/history");
      if (res.data?.success) setHistory(res.data.data?.history || []);
    } catch {}
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const downloadBlob = async (url, filename) => {
    try {
      const res = await apiClient.get(url, { responseType: "blob" });
      const href = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = href;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    } catch (err) {
      showToast("Failed to download Excel file", "error");
    }
  };

  const handlePreview = async (e) => {
    e.preventDefault();
    if (!file) {
      showToast("Please select an .xlsx file first", "error");
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("mode", mode);
    try {
      setLoadingPreview(true);
      setError("");
      setSummary(null);
      const res = await apiClient.post("/warehouse/excel/preview", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (res.data?.success) {
        setPreview(res.data.data);
        showToast("Excel validated on server", "success");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to validate Excel file");
      setPreview(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleImport = async () => {
    if (!file || !preview || preview.validCount === 0) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("mode", mode);
    fd.append("stockMode", stockMode);
    try {
      setImporting(true);
      setError("");
      const res = await apiClient.post("/warehouse/excel/import", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (res.data?.success) {
        setSummary(res.data.data);
        setPreview(null);
        setFile(null);
        showToast("Bulk import completed successfully", "success");
        loadHistory();
      }
    } catch (err) {
      setError(err.response?.data?.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const downloadErrorCsv = (errors) => {
    const csv = ["Row,SKU,Name,Error", ...errors.map((e) => `${e.row},"${e.sku}","${e.name}","${e.error.replace(/"/g, '""')}"`)].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ruchi_excel_import_errors.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#191919]">Bulk Excel Product Upload</h1>
          <p className="text-xs text-[#6B7280]">
            Server-validated XLSX import/export with duplicate SKU detection and transaction-safe commits
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadBlob("/warehouse/excel/template", "ruchi_warehouse_product_template.xlsx")}
            className="px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#DC2626] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#DC2626]" /> Download Template
          </button>
          <button
            type="button"
            onClick={() => downloadBlob("/warehouse/excel/export", "ruchi_warehouse_products.xlsx")}
            className="px-3.5 py-2 rounded-xl bg-[#191919] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#16A34A]" /> Export Products (.xlsx)
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      {/* Upload & Options Card */}
      <form onSubmit={handlePreview} className="ruchi-glass-card rounded-2xl p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-bold text-[#6B7280] mb-1.5">Import Mode</label>
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setPreview(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-bold"
            >
              <option value="CREATE_NEW">A. Create New Products</option>
              <option value="UPDATE_BY_SKU">B. Update Existing Products by SKU</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-[#6B7280] mb-1.5">Stock Handling Mode</label>
            <select
              value={stockMode}
              onChange={(e) => setStockMode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-bold"
            >
              <option value="NONE">Do Not Modify Stock Quantities (Recommended for Updates)</option>
              <option value="OPENING_STOCK">Apply opening_stock as Opening Stock (Create Mode)</option>
              <option value="STOCK_RECEIPT">Add opening_stock as Goods Receipt</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl border-2 border-dashed border-[#E5E7EB] bg-[#F8F8F8]">
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              setPreview(null);
            }}
            className="text-xs font-semibold flex-1"
          />
          <button
            type="submit"
            disabled={loadingPreview || !file}
            className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
          >
            {loadingPreview ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Preview & Validate
          </button>
        </div>
      </form>

      {/* Import Summary */}
      {summary && (
        <div className="bg-[#16A34A]/10 border border-[#16A34A]/30 rounded-2xl p-5 space-y-2 text-xs">
          <div className="flex items-center gap-2 text-[#16A34A] font-black text-sm">
            <CheckCircle2 className="w-5 h-5" /> Import Completed
          </div>
          <p className="text-[#191919] font-semibold">
            Created: <strong>{summary.createdCount}</strong> • Updated: <strong>{summary.updatedCount}</strong> • Skipped Errors:{" "}
            <strong>{summary.errorCount}</strong>
          </p>
        </div>
      )}

      {/* Preview & Row Validation */}
      {preview && (
        <div className="ruchi-glass-card rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-3 py-1 rounded-full bg-[#F8F8F8] border border-[#E5E7EB] font-bold">
                Total Rows: {preview.totalRows}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#16A34A]/10 text-[#16A34A] font-black">
                Valid: {preview.validCount}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#DC2626]/10 text-[#DC2626] font-black">
                Errors: {preview.errorCount}
              </span>
            </div>

            <div className="flex gap-2">
              {preview.errors?.length > 0 && (
                <button
                  type="button"
                  onClick={() => downloadErrorCsv(preview.errors)}
                  className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] font-bold text-[#DC2626] cursor-pointer"
                >
                  Download Error Report (.csv)
                </button>
              )}
              <button
                type="button"
                disabled={importing || preview.validCount === 0}
                onClick={handleImport}
                className="px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-extrabold cursor-pointer disabled:opacity-40"
              >
                {importing ? "Importing..." : `Confirm Import (${preview.validCount} rows)`}
              </button>
            </div>
          </div>

          {preview.errors?.length > 0 && (
            <div className="border border-[#DC2626]/25 rounded-xl overflow-hidden">
              <div className="bg-[#DC2626]/10 px-3 py-2 font-black text-[#DC2626] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Row Validation Errors
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-[#E5E7EB]">
                {preview.errors.map((e, i) => (
                  <div key={i} className="p-2.5 flex justify-between gap-3">
                    <span className="font-mono font-bold">Row {e.row} ({e.sku})</span>
                    <span className="text-[#DC2626] font-semibold text-right">{e.error}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {preview.validRows?.length > 0 && (
            <div className="overflow-x-auto border border-[#E5E7EB] rounded-xl">
              <table className="w-full text-left">
                <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
                  <tr>
                    <th className="p-2.5">Row</th>
                    <th className="p-2.5">SKU</th>
                    <th className="p-2.5">Name</th>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5">Buy</th>
                    <th className="p-2.5">Wholesale</th>
                    <th className="p-2.5">MRP</th>
                    <th className="p-2.5">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {preview.validRows.map((r) => (
                    <tr key={r.row}>
                      <td className="p-2.5">{r.row}</td>
                      <td className="p-2.5 font-mono font-bold">{r.sku}</td>
                      <td className="p-2.5 font-semibold">{r.name}</td>
                      <td className="p-2.5">{r.categoryName}</td>
                      <td className="p-2.5">₹{r.buyPrice}</td>
                      <td className="p-2.5 font-bold">₹{r.wholesalePrice}</td>
                      <td className="p-2.5">₹{r.mrp}</td>
                      <td className="p-2.5">{r.openingStock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Import History */}
      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB] flex items-center gap-2">
          <History className="w-4 h-4 text-[#DC2626]" />
          <h2 className="text-sm font-black text-[#191919]">Excel Import History</h2>
        </div>
        {history.length === 0 ? (
          <p className="p-6 text-xs text-[#6B7280] text-center">No Excel imports recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {history.map((h) => (
              <div key={h.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#191919]">{h.after_data?.filename || "Excel Batch"}</p>
                  <p className="text-[11px] text-[#6B7280]">
                    Mode: {h.after_data?.mode} • Created: {h.after_data?.createdCount ?? 0} • Updated: {h.after_data?.updatedCount ?? 0}
                  </p>
                </div>
                <span className="text-[11px] text-[#6B7280]">{new Date(h.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
