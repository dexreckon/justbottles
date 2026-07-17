"use client";

import { useEffect, useState, useCallback } from "react";
import { fmtRs } from "@/lib/format";

type Debt = {
  id: string;
  lenderName: string;
  principalAmount: number;
  priority: "HIGH" | "MEDIUM" | "LOW";
  notes: string | null;
  totalRepaid: number;
  remainingBalance: number;
};

const PRIORITY_STYLES: Record<string, string> = {
  HIGH: "bg-red-100 text-red-700",
  MEDIUM: "bg-amber-100 text-amber-700",
  LOW: "bg-green-100 text-green-700",
};

export default function DebtsPage() {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);

  const [lenderName, setLenderName] = useState("");
  const [principalAmount, setPrincipalAmount] = useState("");
  const [priority, setPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("MEDIUM");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [repayModal, setRepayModal] = useState<Debt | null>(null);
  const [repayAmount, setRepayAmount] = useState("");
  const [repayDate, setRepayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [repayBusy, setRepayBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/debts");
    if (res.ok) setDebts(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addDebt(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!lenderName.trim() || !principalAmount || Number(principalAmount) <= 0) {
      setError("Enter lender name and a valid principal amount");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/debts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lenderName,
          principalAmount: Number(principalAmount),
          priority,
          notes,
        }),
      });
      if (!res.ok) throw new Error();
      setLenderName("");
      setPrincipalAmount("");
      setNotes("");
      setPriority("MEDIUM");
      await load();
    } catch {
      setError("Failed to add debt");
    } finally {
      setBusy(false);
    }
  }

  async function submitRepayment() {
    if (!repayModal) return;
    const amount = Number(repayAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setRepayBusy(true);
    await fetch(`/api/admin/debts/${repayModal.id}/repayment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, date: repayDate }),
    });
    setRepayModal(null);
    setRepayAmount("");
    setRepayBusy(false);
    await load();
  }

  async function deleteDebt(id: string) {
    if (!confirm("Delete this debt and all its repayment history? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      await fetch(`/api/admin/debts/${id}`, { method: "DELETE" });
      await load();
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) return <p className="text-slate-500 text-lg">Loading debts...</p>;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold text-slate-800">Debts</h1>

      <form onSubmit={addDebt} className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Lender Name</label>
          <input
            value={lenderName}
            onChange={(e) => setLenderName(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Principal Amount (Rs)</label>
          <input
            type="number"
            value={principalAmount}
            onChange={(e) => setPrincipalAmount(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 w-36"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Priority</label>
          <div className="flex gap-2">
            {(["HIGH", "MEDIUM", "LOW"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`px-4 py-2 rounded-lg font-semibold text-sm transition ${
                  priority === p ? PRIORITY_STYLES[p] : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Notes</label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg transition"
        >
          Add Debt
        </button>
        {error && <p className="text-red-600 text-sm">{error}</p>}
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {debts.length === 0 && <p className="text-slate-400">No debts recorded</p>}
        {debts.map((d) => {
          const progress =
            d.principalAmount > 0 ? Math.min((d.totalRepaid / d.principalAmount) * 100, 100) : 0;
          return (
            <div key={d.id} className="bg-white rounded-2xl shadow p-6 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-800">{d.lenderName}</h3>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${PRIORITY_STYLES[d.priority]}`}>
                  {d.priority}
                </span>
              </div>
              <div className="text-sm text-slate-500 flex flex-col gap-1">
                <span>
                  Principal: <span className="font-semibold text-slate-700">{fmtRs(d.principalAmount)}</span>
                </span>
                <span>
                  Repaid: <span className="font-semibold text-green-700">{fmtRs(d.totalRepaid)}</span>
                </span>
                <span>
                  Remaining:{" "}
                  <span className="font-semibold text-red-600">{fmtRs(d.remainingBalance)}</span>
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-3">
                <div
                  className="bg-green-600 h-3 rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              {d.remainingBalance > 0 && (
                <button
                  onClick={() => {
                    setRepayModal(d);
                    setRepayAmount("");
                    setRepayDate(new Date().toISOString().slice(0, 10));
                  }}
                  className="mt-2 bg-slate-800 hover:bg-slate-700 text-white font-medium py-2 rounded-lg transition"
                >
                  Log Repayment
                </button>
              )}
              <button
                onClick={() => deleteDebt(d.id)}
                disabled={deletingId === d.id}
                className="text-red-600 font-medium hover:underline text-sm disabled:opacity-50"
              >
                {deletingId === d.id ? "Deleting..." : "Delete"}
              </button>
            </div>
          );
        })}
      </div>

      {repayModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 shadow-2xl w-full max-w-md flex flex-col gap-4">
            <h2 className="text-xl font-bold text-slate-800">Log Repayment</h2>
            <p className="text-slate-600">{repayModal.lenderName}</p>
            <p className="text-slate-600">
              Remaining: <span className="font-bold text-red-600">{fmtRs(repayModal.remainingBalance)}</span>
            </p>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Amount</label>
              <input
                type="number"
                value={repayAmount}
                onChange={(e) => setRepayAmount(e.target.value)}
                autoFocus
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Date</label>
              <input
                type="date"
                value={repayDate}
                onChange={(e) => setRepayDate(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-3 mt-2">
              <button onClick={() => setRepayModal(null)} className="px-4 py-2 text-slate-500">
                Cancel
              </button>
              <button
                onClick={submitRepayment}
                disabled={repayBusy || !repayAmount || Number(repayAmount) <= 0}
                className="bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-lg transition"
              >
                Confirm Repayment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
