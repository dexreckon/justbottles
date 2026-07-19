"use client";

import { useEffect, useState, useCallback } from "react";
import { fmtRs } from "@/lib/format";
import BulkDeleteByDate from "@/components/admin/BulkDeleteByDate";

const CATEGORIES = [
  "ELECTRICITY",
  "WORKER_SALARY",
  "INTERNET",
  "RENT",
  "MACHINE_MAINTENANCE",
  "FUEL",
  "DAILY_MISC",
  "FOOD",
  "SHIPPING",
  "OTHER",
];

type Expense = {
  id: string;
  category: string;
  amount: number;
  description: string | null;
  date: string;
};

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [monthlySummary, setMonthlySummary] = useState<Record<string, number>>({});
  const [grandTotal, setGrandTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [filterCategory, setFilterCategory] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [category, setCategory] = useState("ELECTRICITY");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filterCategory) params.set("category", filterCategory);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    const res = await fetch(`/api/admin/expenses?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setExpenses(data.expenses);
      setMonthlySummary(data.monthlySummary);
      setGrandTotal(data.grandTotal);
    }
    setLoading(false);
  }, [filterCategory, startDate, endDate]);

  useEffect(() => {
    load();
  }, [load]);

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!amount || Number(amount) <= 0) {
      setError("Enter a valid amount");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, amount: Number(amount), description, date }),
      });
      if (!res.ok) throw new Error();
      setAmount("");
      setDescription("");
      await load();
    } catch {
      setError("Failed to add expense");
    } finally {
      setBusy(false);
    }
  }

  async function deleteExpense(id: string) {
    if (!confirm("Delete this expense? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      await fetch(`/api/admin/expenses/${id}`, { method: "DELETE" });
      await load();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold text-slate-800">Expenses</h1>

      <form onSubmit={addExpense} className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 min-w-[180px]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Amount (Rs)</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 w-32"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Description</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg transition"
        >
          Add Expense
        </button>
        {error && <p className="text-red-600 text-sm">{error}</p>}
      </form>

      <div className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Category</label>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          >
            <option value="">All categories</option>
            {CATEGORIES.concat("DEBT_REPAYMENT").map((c) => (
              <option key={c} value={c}>
                {c.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">From</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">To</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow overflow-x-auto">
        <table className="w-full text-left min-w-[560px]">
          <thead className="bg-slate-50 text-slate-500 text-sm">
            <tr>
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Category</th>
              <th className="px-5 py-3">Amount</th>
              <th className="px-5 py-3">Description</th>
              <th className="px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && (
              <tr>
                <td colSpan={5} className="px-5 py-6 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            )}
            {!loading && expenses.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-6 text-center text-slate-400">
                  No expenses found
                </td>
              </tr>
            )}
            {!loading &&
              expenses.map((e) => (
                <tr key={e.id}>
                  <td className="px-5 py-3">{new Date(e.date).toLocaleDateString()}</td>
                  <td className="px-5 py-3">{e.category.replace(/_/g, " ")}</td>
                  <td className="px-5 py-3 font-semibold">{fmtRs(e.amount)}</td>
                  <td className="px-5 py-3 text-slate-500">{e.description ?? "—"}</td>
                  <td className="px-5 py-3">
                    <button
                      onClick={() => deleteExpense(e.id)}
                      disabled={deletingId === e.id}
                      className="text-red-600 font-medium hover:underline text-sm disabled:opacity-50"
                    >
                      {deletingId === e.id ? "..." : "Delete"}
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <BulkDeleteByDate label="expenses" endpoint="/api/admin/expenses/bulk" onDeleted={load} />

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Monthly Summary</h2>
        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-left min-w-[360px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Total (This Month)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Object.entries(monthlySummary).map(([cat, total]) => (
                <tr key={cat}>
                  <td className="px-5 py-3">{cat.replace(/_/g, " ")}</td>
                  <td className="px-5 py-3 font-semibold">{fmtRs(total)}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold">
                <td className="px-5 py-3">Grand Total</td>
                <td className="px-5 py-3">{fmtRs(grandTotal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
