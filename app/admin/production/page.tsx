"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import BulkDeleteByDate from "@/components/admin/BulkDeleteByDate";

type LogRow = {
  id: string;
  date: string;
  workerName: string;
  size: string;
  style: string | null;
  type: string;
  quantity: number;
};

type ProductionData = {
  logs: LogRow[];
  total: number;
  page: number;
  pageSize: number;
  products: { id: string; label: string }[];
  workers: { id: string; name: string }[];
  monthlySummary: { month: string; product: string; quantity: number }[];
  dailyChart: { date: string; quantity: number }[];
};

export default function ProductionPage() {
  const [data, setData] = useState<ProductionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [productId, setProductId] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (productId) params.set("productId", productId);
    if (workerId) params.set("workerId", workerId);
    params.set("page", String(page));
    const res = await fetch(`/api/admin/production?${params.toString()}`);
    if (res.ok) setData(await res.json());
    setLoading(false);
  }, [startDate, endDate, productId, workerId, page]);

  useEffect(() => {
    load();
  }, [load]);

  const totalPages = data ? Math.max(Math.ceil(data.total / data.pageSize), 1) : 1;

  const [logProductId, setLogProductId] = useState("");
  const [logQuantity, setLogQuantity] = useState("");
  const [logBusy, setLogBusy] = useState(false);
  const [logError, setLogError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function deleteLog(id: string) {
    if (!confirm("Delete this production log? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      await fetch(`/api/admin/production/${id}`, { method: "DELETE" });
      await load();
    } finally {
      setDeletingId(null);
    }
  }

  async function logProduction(e: React.FormEvent) {
    e.preventDefault();
    setLogError("");
    if (!logProductId || !logQuantity || Number(logQuantity) <= 0) {
      setLogError("Select a product and enter a valid quantity");
      return;
    }
    setLogBusy(true);
    try {
      const res = await fetch("/api/worker/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: logProductId, quantity: Number(logQuantity) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to log production");
      }
      setLogProductId("");
      setLogQuantity("");
      await load();
    } catch (e) {
      setLogError(e instanceof Error ? e.message : "Failed to log production");
    } finally {
      setLogBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold text-slate-800">Production</h1>

      <form onSubmit={logProduction} className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end">
        <h2 className="w-full text-lg font-bold text-slate-800 -mb-1">Log Production</h2>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Product</label>
          <select
            value={logProductId}
            onChange={(e) => setLogProductId(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 min-w-[180px]"
          >
            <option value="">Select product</option>
            {data?.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Quantity</label>
          <input
            type="number"
            value={logQuantity}
            onChange={(e) => setLogQuantity(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 w-28"
          />
        </div>
        <button
          type="submit"
          disabled={logBusy}
          className="bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg transition"
        >
          Log Production
        </button>
        {logError && <p className="text-red-600 text-sm">{logError}</p>}
      </form>

      <div className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">From</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">To</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Product</label>
          <select
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 rounded-lg px-3 py-2 min-w-[180px]"
          >
            <option value="">All products</option>
            {data?.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Worker</label>
          <select
            value={workerId}
            onChange={(e) => {
              setWorkerId(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 rounded-lg px-3 py-2 min-w-[160px]"
          >
            <option value="">All workers</option>
            {data?.workers.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
        {(startDate || endDate || productId || workerId) && (
          <button
            onClick={() => {
              setStartDate("");
              setEndDate("");
              setProductId("");
              setWorkerId("");
              setPage(1);
            }}
            className="text-slate-500 text-sm font-medium hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow overflow-x-auto">
        <table className="w-full text-left min-w-[720px]">
          <thead className="bg-slate-50 text-slate-500 text-sm">
            <tr>
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Worker</th>
              <th className="px-5 py-3">Size</th>
              <th className="px-5 py-3">Style</th>
              <th className="px-5 py-3">Type</th>
              <th className="px-5 py-3">Quantity</th>
              <th className="px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && (
              <tr>
                <td colSpan={7} className="px-5 py-6 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            )}
            {!loading && data?.logs.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-6 text-center text-slate-400">
                  No production logs found
                </td>
              </tr>
            )}
            {!loading &&
              data?.logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-3">{new Date(log.date).toLocaleDateString()}</td>
                  <td className="px-5 py-3">{log.workerName}</td>
                  <td className="px-5 py-3">{log.size}</td>
                  <td className="px-5 py-3">{log.style ?? "—"}</td>
                  <td className="px-5 py-3">{log.type}</td>
                  <td className="px-5 py-3 font-semibold">{log.quantity}</td>
                  <td className="px-5 py-3">
                    <button
                      onClick={() => deleteLog(log.id)}
                      disabled={deletingId === log.id}
                      className="text-red-600 font-medium hover:underline text-sm disabled:opacity-50"
                    >
                      {deletingId === log.id ? "..." : "Delete"}
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {data && data.total > data.pageSize && (
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
            disabled={page <= 1}
            className="px-4 py-2 bg-white rounded-lg shadow disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-slate-600">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            disabled={page >= totalPages}
            className="px-4 py-2 bg-white rounded-lg shadow disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      <BulkDeleteByDate label="production logs" endpoint="/api/admin/production/bulk" onDeleted={load} />

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Daily Production (This Month)</h2>
        <div className="bg-white rounded-2xl shadow p-6 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.dailyChart ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="quantity" fill="#16a34a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Monthly Summary</h2>
        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-left min-w-[480px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="px-5 py-3">Month</th>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Total Quantity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.monthlySummary.map((row) => (
                <tr key={`${row.month}-${row.product}`}>
                  <td className="px-5 py-3">{row.month}</td>
                  <td className="px-5 py-3">{row.product}</td>
                  <td className="px-5 py-3 font-semibold">{row.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
