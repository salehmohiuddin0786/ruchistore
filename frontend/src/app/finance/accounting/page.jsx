"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, Plus, RotateCcw } from "lucide-react";
import apiClient from "../../../api/apiClient";
import { useToast } from "../../../context/ToastContext";
import { StatusBadge, ErrorBanner } from "../../../components/portal/PortalUI";

export default function FinanceAccountingPage() {
  const { showToast } = useToast();
  const [coa, setCoa] = useState([]);
  const [journals, setJournals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [coaForm, setCoaForm] = useState({ code: "", name: "", accountGroup: "EXPENSE" });
  const [jeDesc, setJeDesc] = useState("");
  const [jeDate, setJeDate] = useState(new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState([
    { coaAccountId: "", debit: "", credit: "", memo: "" },
    { coaAccountId: "", debit: "", credit: "", memo: "" },
  ]);

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const [cRes, jRes] = await Promise.all([apiClient.get("/finance-erp/coa"), apiClient.get("/finance-erp/journals")]);
      const accounts = cRes.data?.data?.accounts || [];
      setCoa(accounts);
      setJournals(jRes.data?.data?.journals || []);
      if (accounts.length >= 2 && !lines[0].coaAccountId) {
        setLines([
          { coaAccountId: String(accounts[0].id), debit: "", credit: "", memo: "" },
          { coaAccountId: String(accounts[1].id), debit: "", credit: "", memo: "" },
        ]);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load Chart of Accounts & Journals");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const totalDebit = lines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + Number(l.credit || 0), 0);
  const isBalanced = totalDebit > 0 && Math.round(totalDebit * 100) === Math.round(totalCredit * 100);

  const handlePostJournal = async (e) => {
    e.preventDefault();
    if (!isBalanced) return showToast("Total Debit must equal Total Credit", "error");
    try {
      await apiClient.post("/finance-erp/journals", { entryDate: jeDate, description: jeDesc || "Manual Journal Entry", lines });
      showToast("Balanced journal entry posted", "success");
      setJeDesc("");
      setLines((ls) => ls.map((l) => ({ ...l, debit: "", credit: "", memo: "" })));
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to post journal", "error");
    }
  };

  const handleReverse = async (id) => {
    try {
      await apiClient.post(`/finance-erp/journals/${id}/reverse`, { reason: "Manual reversal" });
      showToast("Journal reversed with offsetting entry", "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Reversal failed", "error");
    }
  };

  const handleCreateCoa = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post("/finance-erp/coa", coaForm);
      showToast("Account added to Chart of Accounts", "success");
      setCoaForm({ code: "", name: "", accountGroup: "EXPENSE" });
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to add account", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#191919]">Chart of Accounts &amp; Double-Entry Journals</h1>
        <p className="text-xs text-[#6B7280]">Every posted journal strictly enforces Total Debit = Total Credit; corrections use immutable reversals</p>
      </div>
      <ErrorBanner message={error} onRetry={load} />

      {/* Manual Double-Entry Journal Form */}
      <form onSubmit={handlePostJournal} className="ruchi-glass-card rounded-2xl p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black text-[#191919] flex items-center gap-2"><BookOpen className="w-4 h-4 text-[#DC2626]" /> Post Manual Journal Entry</h2>
          <span className={`px-3 py-1 rounded-full font-black ${isBalanced ? "bg-[#16A34A]/10 text-[#16A34A]" : "bg-[#DC2626]/10 text-[#DC2626]"}`}>
            Debit ₹{totalDebit.toFixed(2)} = Credit ₹{totalCredit.toFixed(2)} {isBalanced ? "(Balanced)" : "(Unbalanced)"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input type="date" value={jeDate} onChange={(e) => setJeDate(e.target.value)} className="px-3 py-2 rounded-xl" />
          <input required placeholder="Journal Description *" value={jeDesc} onChange={(e) => setJeDesc(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded-xl" />
        </div>

        <div className="space-y-2">
          {lines.map((line, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select value={line.coaAccountId} onChange={(e) => setLines(lines.map((l, i) => i === idx ? { ...l, coaAccountId: e.target.value } : l))} className="px-3 py-2 rounded-xl">
                {coa.map((c) => <option key={c.id} value={c.id}>{c.code} - {c.name}</option>)}
              </select>
              <input type="number" step="0.01" min="0" placeholder="Debit (₹)" value={line.debit} onChange={(e) => setLines(lines.map((l, i) => i === idx ? { ...l, debit: e.target.value, credit: "" } : l))} className="px-3 py-2 rounded-xl font-bold" />
              <input type="number" step="0.01" min="0" placeholder="Credit (₹)" value={line.credit} onChange={(e) => setLines(lines.map((l, i) => i === idx ? { ...l, credit: e.target.value, debit: "" } : l))} className="px-3 py-2 rounded-xl font-bold" />
              <input placeholder="Memo" value={line.memo} onChange={(e) => setLines(lines.map((l, i) => i === idx ? { ...l, memo: e.target.value } : l))} className="px-3 py-2 rounded-xl" />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap justify-between gap-2">
          <button type="button" onClick={() => setLines([...lines, { coaAccountId: coa[0]?.id ? String(coa[0].id) : "", debit: "", credit: "", memo: "" }])} className="px-3 py-2 rounded-xl bg-[#F8F8F8] border border-[#191919]/20 font-bold cursor-pointer">
            + Add Line
          </button>
          <button type="submit" disabled={!isBalanced} className="px-5 py-2 rounded-xl bg-[#DC2626] text-white font-extrabold cursor-pointer disabled:opacity-40">
            Post Journal Entry
          </button>
        </div>
      </form>

      {/* Journal Entries */}
      <div className="ruchi-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB]"><h2 className="text-sm font-black">General Ledger Journal Entries ({journals.length})</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#E5E7EB] text-[10px] font-black uppercase text-[#6B7280]">
              <tr><th className="p-3">JE #</th><th className="p-3">Date</th><th className="p-3">Description</th><th className="p-3">Debit</th><th className="p-3">Credit</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {journals.map((j) => (
                <tr key={j.id}>
                  <td className="p-3 font-mono font-bold whitespace-nowrap">{j.entry_number}</td>
                  <td className="p-3 text-[#6B7280] whitespace-nowrap">{j.entry_date}</td>
                  <td className="p-3">{j.description}</td>
                  <td className="p-3 font-bold">₹{Number(j.total_debit).toFixed(2)}</td>
                  <td className="p-3 font-bold">₹{Number(j.total_credit).toFixed(2)}</td>
                  <td className="p-3"><StatusBadge status={j.status} /></td>
                  <td className="p-3 text-right">
                    {j.status === "POSTED" && (
                      <button type="button" onClick={() => handleReverse(j.id)} className="px-2.5 py-1 rounded-lg bg-[#F59E0B]/15 text-[#B45309] font-bold inline-flex items-center gap-1 cursor-pointer">
                        <RotateCcw className="w-3 h-3" /> Reverse
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Chart of Accounts */}
      <div className="ruchi-glass-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-black">Chart of Accounts ({coa.length})</h2>
          <form onSubmit={handleCreateCoa} className="flex flex-wrap gap-2 text-xs">
            <input required placeholder="Code (e.g. 5099)" value={coaForm.code} onChange={(e) => setCoaForm({ ...coaForm, code: e.target.value })} className="px-3 py-1.5 rounded-xl w-32 font-mono" />
            <input required placeholder="Account Name" value={coaForm.name} onChange={(e) => setCoaForm({ ...coaForm, name: e.target.value })} className="px-3 py-1.5 rounded-xl" />
            <select value={coaForm.accountGroup} onChange={(e) => setCoaForm({ ...coaForm, accountGroup: e.target.value })} className="px-3 py-1.5 rounded-xl">
              <option value="ASSET">Asset</option>
              <option value="LIABILITY">Liability</option>
              <option value="EQUITY">Equity</option>
              <option value="INCOME">Income</option>
              <option value="EXPENSE">Expense</option>
            </select>
            <button type="submit" className="px-3 py-1.5 rounded-xl bg-[#191919] text-white font-bold inline-flex items-center gap-1 cursor-pointer"><Plus className="w-3 h-3" /> Add</button>
          </form>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          {coa.map((c) => (
            <div key={c.id} className="p-2.5 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] flex items-center justify-between gap-2">
              <span className="font-bold truncate"><span className="font-mono text-[#DC2626] mr-1.5">{c.code}</span>{c.name}</span>
              <span className="text-[10px] font-black uppercase text-[#6B7280] shrink-0">{c.account_group}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
