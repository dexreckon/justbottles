"use client";

import { useEffect, useState, useCallback } from "react";
import { fmtRs } from "@/lib/format";

type Product = {
  id: string;
  size: string;
  style: string | null;
  type: string;
  pricePerUnit: number;
  costPerUnit: number;
  supportsHandleCap: boolean;
  isActive: boolean;
  rawMaterialStock: number;
  bottlesMade: number;
};

type EditField = "price" | "cost";
type EditTarget = { size: string; type: string; field: EditField };

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [editValue, setEditValue] = useState("");
  const [saving, setSaving] = useState(false);

  const [newStyleSize, setNewStyleSize] = useState("");
  const [newStyleName, setNewStyleName] = useState("");
  const [newSizeName, setNewSizeName] = useState("");
  const [formError, setFormError] = useState("");
  const [formBusy, setFormBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/products");
    if (res.ok) setProducts(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sizes = Array.from(new Set(products.map((p) => p.size)));

  function startEdit(p: Product, field: EditField) {
    setEditing({ size: p.size, type: p.type, field });
    setEditValue(String(field === "price" ? p.pricePerUnit : p.costPerUnit));
  }

  async function saveEdit() {
    if (!editing) return;
    const value = Number(editValue);
    if (!Number.isFinite(value) || value < 0) return;
    setSaving(true);
    const endpoint =
      editing.field === "price"
        ? "/api/admin/products/price-by-type"
        : "/api/admin/products/cost-by-type";
    const bodyKey = editing.field === "price" ? "pricePerUnit" : "costPerUnit";
    await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ size: editing.size, type: editing.type, [bodyKey]: value }),
    });
    setEditing(null);
    setSaving(false);
    await load();
  }

  async function toggleActive(p: Product) {
    await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    await load();
  }

  async function toggleHandleCap(p: Product) {
    await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ supportsHandleCap: !p.supportsHandleCap }),
    });
    await load();
  }

  async function addStyle(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!newStyleSize || !newStyleName.trim()) {
      setFormError("Select a size and enter a style name");
      return;
    }
    setFormBusy(true);
    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ size: newStyleSize, style: newStyleName.trim() }),
      });
      if (!res.ok) throw new Error();
      setNewStyleName("");
      await load();
    } catch {
      setFormError("Failed to add style");
    } finally {
      setFormBusy(false);
    }
  }

  async function addSize(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!newSizeName.trim()) {
      setFormError("Enter a size name");
      return;
    }
    setFormBusy(true);
    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ size: newSizeName.trim(), style: null }),
      });
      if (!res.ok) throw new Error();
      setNewSizeName("");
      await load();
    } catch {
      setFormError("Failed to add size");
    } finally {
      setFormBusy(false);
    }
  }

  if (loading) return <p className="text-slate-500 text-lg">Loading products...</p>;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold text-slate-800">Products</h1>

      <div className="bg-white rounded-2xl shadow overflow-x-auto">
        <table className="w-full text-left min-w-[1080px]">
          <thead className="bg-slate-50 text-slate-500 text-sm">
            <tr>
              <th className="px-5 py-3">Size</th>
              <th className="px-5 py-3">Style</th>
              <th className="px-5 py-3">Type</th>
              <th className="px-5 py-3">Price (Rs)</th>
              <th className="px-5 py-3">Cost (Rs)</th>
              <th className="px-5 py-3">Profit / Unit</th>
              <th className="px-5 py-3">Raw Material Stock</th>
              <th className="px-5 py-3">Bottles Made</th>
              <th className="px-5 py-3">Handle Cap</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => {
              const isEditingPrice =
                editing &&
                editing.field === "price" &&
                editing.size === p.size &&
                editing.type === p.type;
              const isEditingCost =
                editing &&
                editing.field === "cost" &&
                editing.size === p.size &&
                editing.type === p.type;
              const profit = p.pricePerUnit - p.costPerUnit;
              return (
                <tr key={p.id} className={!p.isActive ? "opacity-50" : ""}>
                  <td className="px-5 py-3">{p.size}</td>
                  <td className="px-5 py-3">{p.style ?? "—"}</td>
                  <td className="px-5 py-3">{p.type}</td>
                  <td className="px-5 py-3">
                    {isEditingPrice ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="w-24 border border-slate-300 rounded-lg px-2 py-1"
                          autoFocus
                        />
                        <button
                          onClick={saveEdit}
                          disabled={saving}
                          className="text-green-700 font-semibold"
                        >
                          Save
                        </button>
                        <button onClick={() => setEditing(null)} className="text-slate-400">
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => startEdit(p, "price")}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        {fmtRs(p.pricePerUnit)}
                      </button>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    {isEditingCost ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="w-24 border border-slate-300 rounded-lg px-2 py-1"
                          autoFocus
                        />
                        <button
                          onClick={saveEdit}
                          disabled={saving}
                          className="text-green-700 font-semibold"
                        >
                          Save
                        </button>
                        <button onClick={() => setEditing(null)} className="text-slate-400">
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => startEdit(p, "cost")}
                        className="font-semibold text-orange-700 hover:underline"
                      >
                        {fmtRs(p.costPerUnit)}
                      </button>
                    )}
                  </td>
                  <td
                    className={`px-5 py-3 font-semibold ${
                      profit > 0 ? "text-green-700" : profit < 0 ? "text-red-600" : "text-slate-500"
                    }`}
                  >
                    {fmtRs(profit)}
                  </td>
                  <td
                    className={`px-5 py-3 font-semibold ${
                      p.rawMaterialStock < 0 ? "text-red-600" : "text-slate-700"
                    }`}
                  >
                    {p.rawMaterialStock}
                  </td>
                  <td className="px-5 py-3">{p.bottlesMade}</td>
                  <td className="px-5 py-3">
                    <input
                      type="checkbox"
                      checked={p.supportsHandleCap}
                      onChange={() => toggleHandleCap(p)}
                      className="w-4 h-4"
                    />
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`text-xs font-semibold px-2 py-1 rounded-full ${
                        p.isActive
                          ? "bg-green-100 text-green-700"
                          : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {p.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <button
                      onClick={() => toggleActive(p)}
                      className="text-sm font-medium text-slate-600 hover:underline"
                    >
                      {p.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-400 -mt-4">
        Changing a price or cost updates all products of that size + type together. Cost is always
        manual — it never changes on its own when you log a raw material purchase. Raw Material
        Stock = raw material allocated to this style minus bottles produced from it; it can go
        negative if you produce more than you&apos;ve allocated. Handle Cap marks which products
        offer the handle cap add-on at sale time.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={addStyle} className="bg-white rounded-2xl shadow p-6 flex flex-col gap-4">
          <h2 className="text-lg font-bold text-slate-800">Add New Style</h2>
          <select
            value={newStyleSize}
            onChange={(e) => setNewStyleSize(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          >
            <option value="">Select size</option>
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="New style name (e.g. Nestle)"
            value={newStyleName}
            onChange={(e) => setNewStyleName(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
          <button
            type="submit"
            disabled={formBusy}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold py-2 rounded-lg transition"
          >
            Add Style (creates Mix + Pure)
          </button>
        </form>

        <form onSubmit={addSize} className="bg-white rounded-2xl shadow p-6 flex flex-col gap-4">
          <h2 className="text-lg font-bold text-slate-800">Add New Size</h2>
          <input
            type="text"
            placeholder="New size name (e.g. 19L)"
            value={newSizeName}
            onChange={(e) => setNewSizeName(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
          <button
            type="submit"
            disabled={formBusy}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold py-2 rounded-lg transition"
          >
            Add Size (creates Mix + Pure)
          </button>
        </form>
      </div>
      {formError && <p className="text-red-600">{formError}</p>}
    </div>
  );
}
