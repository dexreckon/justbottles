"use client";

import { useEffect, useState, useCallback } from "react";
import { fmtRs } from "@/lib/format";
import BulkDeleteByDate from "@/components/admin/BulkDeleteByDate";

type WasteLogRow = {
  id: string;
  date: string;
  workerName: string;
  size: string;
  style: string | null;
  type: string;
  quantity: number;
  notes: string | null;
};

type ProductOption = { id: string; label: string; lastUnitCost: number };

type WasteSaleRow = {
  id: string;
  date: string;
  productLabel: string;
  quantity: number;
  recoveredAmount: number;
  notes: string | null;
};

type MonthlySummaryRow = { product: string; wasted: number; recovered: number };

export default function WastePage() {
  const [logs, setLogs] = useState<WasteLogRow[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [wasteSales, setWasteSales] = useState<WasteSaleRow[]>([]);
  const [monthlySummary, setMonthlySummary] = useState<MonthlySummaryRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterProduct, setFilterProduct] = useState("");

  const [rawCostPerUnit, setRawCostPerUnit] = useState("");
  const [profitPerBottle, setProfitPerBottle] = useState("");
  const [wastedBottles, setWastedBottles] = useState("");

  const [sellProductId, setSellProductId] = useState("");
  const [sellQty, setSellQty] = useState("");
  const [sellUnitCost, setSellUnitCost] = useState("");
  const [sellNotes, setSellNotes] = useState("");
  const [sellBusy, setSellBusy] = useState(false);
  const [sellError, setSellError] = useState("");

  const [logProductId, setLogProductId] = useState("");
  const [logQuantity, setLogQuantity] = useState("");
  const [logBusy, setLogBusy] = useState(false);
  const [logError, setLogError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function deleteLog(id: string) {
    if (!confirm("Delete this waste log? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      await fetch(`/api/admin/waste/${id}`, { method: "DELETE" });
      await load();
    } finally {
      setDeletingId(null);
    }
  }

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (filterProduct) params.set("productId", filterProduct);
    const res = await fetch(`/api/admin/waste?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setLogs(data.logs);
      setProducts(data.products);
      setWasteSales(data.wasteSales);
      setMonthlySummary(data.monthlySummary);
    }
    setLoading(false);
  }, [startDate, endDate, filterProduct]);

  useEffect(() => {
    load();
  }, [load]);

  const totalRawLost = (Number(wastedBottles) || 0) * (Number(rawCostPerUnit) || 0);
  const lostProfit = (Number(wastedBottles) || 0) * (Number(profitPerBottle) || 0);
  const breakevenBottles =
    Number(profitPerBottle) > 0 ? Math.ceil(totalRawLost / Number(profitPerBottle)) : 0;

  const recoveredAmount = (Number(sellQty) || 0) * (Number(sellUnitCost) || 0) * 0.5;

  function selectSellProduct(id: string) {
    setSellProductId(id);
    const product = products.find((p) => p.id === id);
    if (product) setSellUnitCost(String(product.lastUnitCost || ""));
  }

  async function submitSell(e: React.FormEvent) {
    e.preventDefault();
    setSellError("");
    if (!sellProductId || !sellQty || Number(sellQty) <= 0 || !sellUnitCost) {
      setSellError("Select a product and enter quantity and unit cost");
      return;
    }
    setSellBusy(true);
    try {
      const res = await fetch("/api/admin/waste/sell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: sellProductId,
          quantity: Number(sellQty),
          unitCost: Number(sellUnitCost),
          notes: sellNotes,
        }),
      });
      if (!res.ok) throw new Error();
      setSellQty("");
      setSellNotes("");
      await load();
    } catch {
      setSellError("Failed to record waste sale");
    } finally {
      setSellBusy(false);
    }
  }

  async function logWaste(e: React.FormEvent) {
    e.preventDefault();
    setLogError("");
    if (!logProductId || !logQuantity || Number(logQuantity) <= 0) {
      setLogError("Select a product and enter a valid quantity");
      return;
    }
    setLogBusy(true);
    try {
      const res = await fetch("/api/worker/waste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: logProductId, quantity: Number(logQuantity) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to log waste");
      }
      setLogProductId("");
      setLogQuantity("");
      await load();
    } catch (e) {
      setLogError(e instanceof Error ? e.message : "Failed to log waste");
    } finally {
      setLogBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold text-slate-800">Waste</h1>

      <form onSubmit={logWaste} className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end">
        <h2 className="w-full text-lg font-bold text-slate-800 -mb-1">Log Waste</h2>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Product</label>
          <select
            value={logProductId}
            onChange={(e) => setLogProductId(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 min-w-[180px]"
          >
            <option value="">Select product</option>
            {products.map((p) => (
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
          className="bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg transition"
        >
          Log Waste
        </button>
        {logError && <p className="text-red-600 text-sm">{logError}</p>}
      </form>

      <div className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end">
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
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Product</label>
          <select
            value={filterProduct}
            onChange={(e) => setFilterProduct(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 min-w-[180px]"
          >
            <option value="">All products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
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
              <th className="px-5 py-3">Notes</th>
              <th className="px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && (
              <tr>
                <td colSpan={8} className="px-5 py-6 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            )}
            {!loading && logs.length === 0 && (
              <tr>
                <td colSpan={8} className="px-5 py-6 text-center text-slate-400">
                  No waste logs found
                </td>
              </tr>
            )}
            {!loading &&
              logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-3">{new Date(log.date).toLocaleDateString()}</td>
                  <td className="px-5 py-3">{log.workerName}</td>
                  <td className="px-5 py-3">{log.size}</td>
                  <td className="px-5 py-3">{log.style ?? "—"}</td>
                  <td className="px-5 py-3">{log.type}</td>
                  <td className="px-5 py-3 font-semibold">{log.quantity}</td>
                  <td className="px-5 py-3 text-slate-500">{log.notes ?? "—"}</td>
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

      <BulkDeleteByDate label="waste logs" endpoint="/api/admin/waste/bulk" onDeleted={load} />

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Waste Calculator</h2>
        <div className="bg-white rounded-2xl shadow p-6 flex flex-col gap-4">
          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Raw Material Cost / Unit (Rs)</label>
              <input
                type="number"
                value={rawCostPerUnit}
                onChange={(e) => setRawCostPerUnit(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 w-40"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Profit / Bottle (Rs)</label>
              <input
                type="number"
                value={profitPerBottle}
                onChange={(e) => setProfitPerBottle(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 w-40"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Wasted Bottles</label>
              <input
                type="number"
                value={wastedBottles}
                onChange={(e) => setWastedBottles(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 w-40"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <p className="text-sm text-slate-500">Total Raw Material Lost</p>
              <p className="text-2xl font-bold text-red-600">{fmtRs(totalRawLost)}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Lost Profit</p>
              <p className="text-2xl font-bold text-red-600">{fmtRs(lostProfit)}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Breakeven Bottles Needed</p>
              <p className="text-2xl font-bold text-slate-800">{breakevenBottles}</p>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Sell Waste</h2>
        <form onSubmit={submitSell} className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-500">Product</label>
            <select
              value={sellProductId}
              onChange={(e) => selectSellProduct(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 min-w-[180px]"
            >
              <option value="">Select product</option>
              {products.map((p) => (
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
              value={sellQty}
              onChange={(e) => setSellQty(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 w-28"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-500">Unit Cost (Rs)</label>
            <input
              type="number"
              value={sellUnitCost}
              onChange={(e) => setSellUnitCost(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 w-32"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-500">Notes</label>
            <input
              value={sellNotes}
              onChange={(e) => setSellNotes(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-slate-500">Recovered (50%)</span>
            <span className="font-bold text-lg text-green-700">{fmtRs(recoveredAmount)}</span>
          </div>
          <button
            type="submit"
            disabled={sellBusy}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg transition"
          >
            Record Sale
          </button>
          {sellError && <p className="text-red-600 text-sm">{sellError}</p>}
        </form>
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Waste Sales History</h2>
        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-left min-w-[600px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Quantity</th>
                <th className="px-5 py-3">Recovered</th>
                <th className="px-5 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {wasteSales.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3">{new Date(s.date).toLocaleDateString()}</td>
                  <td className="px-5 py-3">{s.productLabel}</td>
                  <td className="px-5 py-3">{s.quantity}</td>
                  <td className="px-5 py-3 font-semibold text-green-700">{fmtRs(s.recoveredAmount)}</td>
                  <td className="px-5 py-3 text-slate-500">{s.notes ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Monthly Waste Summary</h2>
        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-left min-w-[480px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Total Wasted</th>
                <th className="px-5 py-3">Total Recovered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlySummary.map((row) => (
                <tr key={row.product}>
                  <td className="px-5 py-3">{row.product}</td>
                  <td className="px-5 py-3">{row.wasted}</td>
                  <td className="px-5 py-3 font-semibold text-green-700">{fmtRs(row.recovered)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
