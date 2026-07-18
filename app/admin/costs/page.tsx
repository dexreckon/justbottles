"use client";

import { useEffect, useState, useCallback } from "react";
import { fmtRs } from "@/lib/format";

type Supplier = {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  totalOwed: number;
  totalPurchased: number;
  totalPaid: number;
};

type Purchase = {
  id: string;
  date: string;
  supplierId: string;
  supplierName: string;
  materialLabel: string;
  size: string;
  type: string;
  quantity: number;
  unitCost: number;
  shippingCost: number;
  totalCost: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: "PAID" | "PARTIAL" | "UNPAID";
};

type ProductOption = { id: string; size: string; style: string | null; type: string };

type Pool = {
  size: string;
  type: string;
  purchased: number;
  allocated: number;
  remaining: number;
  styles: { id: string; label: string }[];
};

type HandleCapPurchaseRow = {
  id: string;
  date: string;
  supplierName: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
};

type HandleCapData = {
  purchases: HandleCapPurchaseRow[];
  stock: number;
  lastUnitCost: number;
  addOnPrice: number;
};

const STATUS_COLORS: Record<string, string> = {
  PAID: "bg-green-100 text-green-700",
  PARTIAL: "bg-amber-100 text-amber-700",
  UNPAID: "bg-red-100 text-red-700",
};

export default function CostsPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [pools, setPools] = useState<Pool[]>([]);
  const [handleCap, setHandleCap] = useState<HandleCapData | null>(null);
  const [loading, setLoading] = useState(true);

  const [supplierName, setSupplierName] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");
  const [supplierNotes, setSupplierNotes] = useState("");
  const [supplierBusy, setSupplierBusy] = useState(false);

  const [pSupplierId, setPSupplierId] = useState("");
  const [pSizeType, setPSizeType] = useState("");
  const [pQuantity, setPQuantity] = useState("");
  const [pUnitCost, setPUnitCost] = useState("");
  const [pShipping, setPShipping] = useState("0");
  const [pDate, setPDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pStatus, setPStatus] = useState<"PAID" | "PARTIAL" | "UNPAID">("UNPAID");
  const [pAmountPaid, setPAmountPaid] = useState("");
  const [purchaseBusy, setPurchaseBusy] = useState(false);
  const [purchaseError, setPurchaseError] = useState("");

  const [payModal, setPayModal] = useState<Purchase | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [payBusy, setPayBusy] = useState(false);

  const [allocateModal, setAllocateModal] = useState<Pool | null>(null);
  const [allocateValues, setAllocateValues] = useState<Record<string, string>>({});
  const [allocateBusy, setAllocateBusy] = useState(false);
  const [allocateError, setAllocateError] = useState("");

  const [hcSupplierId, setHcSupplierId] = useState("");
  const [hcQuantity, setHcQuantity] = useState("");
  const [hcUnitCost, setHcUnitCost] = useState("");
  const [hcBusy, setHcBusy] = useState(false);
  const [hcError, setHcError] = useState("");
  const [addOnPriceInput, setAddOnPriceInput] = useState("");
  const [addOnSaving, setAddOnSaving] = useState(false);

  const load = useCallback(async () => {
    const [sRes, pRes, prodRes, poolRes, hcRes] = await Promise.all([
      fetch("/api/admin/suppliers"),
      fetch("/api/admin/costs/purchases"),
      fetch("/api/admin/products"),
      fetch("/api/admin/costs/pool"),
      fetch("/api/admin/handle-cap/purchases"),
    ]);
    if (sRes.ok) setSuppliers(await sRes.json());
    if (pRes.ok) setPurchases(await pRes.json());
    if (prodRes.ok) setProducts(await prodRes.json());
    if (poolRes.ok) setPools(await poolRes.json());
    if (hcRes.ok) {
      const data = await hcRes.json();
      setHandleCap(data);
      setAddOnPriceInput(String(data.addOnPrice));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sizeTypeOptions = Array.from(
    new Map(products.map((p) => [`${p.size}__${p.type}`, { size: p.size, type: p.type }])).values()
  );

  const totalCost =
    (Number(pQuantity) || 0) * (Number(pUnitCost) || 0) + (Number(pShipping) || 0);
  const balanceDue = Math.max(
    totalCost - (pStatus === "PAID" ? totalCost : pStatus === "UNPAID" ? 0 : Number(pAmountPaid) || 0),
    0
  );

  async function addSupplier(e: React.FormEvent) {
    e.preventDefault();
    if (!supplierName.trim()) return;
    setSupplierBusy(true);
    await fetch("/api/admin/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: supplierName, phone: supplierPhone, notes: supplierNotes }),
    });
    setSupplierName("");
    setSupplierPhone("");
    setSupplierNotes("");
    setSupplierBusy(false);
    await load();
  }

  async function addPurchase(e: React.FormEvent) {
    e.preventDefault();
    setPurchaseError("");
    if (!pSupplierId || !pSizeType || !pQuantity || !pUnitCost) {
      setPurchaseError("Fill in supplier, material, quantity and unit cost");
      return;
    }
    const [size, type] = pSizeType.split("__");
    setPurchaseBusy(true);
    try {
      const res = await fetch("/api/admin/costs/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: pSupplierId,
          size,
          type,
          quantity: Number(pQuantity),
          unitCost: Number(pUnitCost),
          shippingCost: Number(pShipping) || 0,
          purchaseDate: pDate,
          paymentStatus: pStatus,
          amountPaid: Number(pAmountPaid) || 0,
        }),
      });
      if (!res.ok) throw new Error();
      setPQuantity("");
      setPUnitCost("");
      setPShipping("0");
      setPAmountPaid("");
      setPStatus("UNPAID");
      await load();
    } catch {
      setPurchaseError("Failed to save purchase");
    } finally {
      setPurchaseBusy(false);
    }
  }

  async function submitPayment() {
    if (!payModal) return;
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setPayBusy(true);
    await fetch("/api/admin/costs/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purchaseId: payModal.id, amount, notes: payNotes }),
    });
    setPayModal(null);
    setPayAmount("");
    setPayNotes("");
    setPayBusy(false);
    await load();
  }

  function openAllocate(pool: Pool) {
    setAllocateModal(pool);
    setAllocateValues({});
    setAllocateError("");
  }

  async function submitAllocate() {
    if (!allocateModal) return;
    setAllocateError("");
    const allocations = Object.entries(allocateValues)
      .map(([productId, v]) => ({ productId, quantity: Number(v) }))
      .filter((a) => Number.isFinite(a.quantity) && a.quantity > 0);
    if (allocations.length === 0) {
      setAllocateError("Enter at least one quantity to allocate");
      return;
    }
    const total = allocations.reduce((sum, a) => sum + a.quantity, 0);
    if (total > allocateModal.remaining) {
      setAllocateError(`Only ${allocateModal.remaining} units remaining in this pool`);
      return;
    }
    setAllocateBusy(true);
    try {
      const res = await fetch("/api/admin/costs/allocate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ size: allocateModal.size, type: allocateModal.type, allocations }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to allocate");
      }
      setAllocateModal(null);
      setAllocateValues({});
      await load();
    } catch (e) {
      setAllocateError(e instanceof Error ? e.message : "Failed to allocate");
    } finally {
      setAllocateBusy(false);
    }
  }

  async function addHandleCapPurchase(e: React.FormEvent) {
    e.preventDefault();
    setHcError("");
    if (!hcSupplierId || !hcQuantity || !hcUnitCost) {
      setHcError("Fill in supplier, quantity and unit cost");
      return;
    }
    setHcBusy(true);
    try {
      const res = await fetch("/api/admin/handle-cap/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: hcSupplierId,
          quantity: Number(hcQuantity),
          unitCost: Number(hcUnitCost),
        }),
      });
      if (!res.ok) throw new Error();
      setHcQuantity("");
      setHcUnitCost("");
      await load();
    } catch {
      setHcError("Failed to save handle cap purchase");
    } finally {
      setHcBusy(false);
    }
  }

  async function saveAddOnPrice() {
    const value = Number(addOnPriceInput);
    if (!Number.isFinite(value) || value < 0) return;
    setAddOnSaving(true);
    await fetch("/api/admin/handle-cap/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addOnPrice: value }),
    });
    setAddOnSaving(false);
    await load();
  }

  if (loading) return <p className="text-slate-500 text-lg">Loading costs...</p>;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold text-slate-800">Costs</h1>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Suppliers</h2>
        <div className="bg-white rounded-2xl shadow overflow-x-auto mb-4">
          <table className="w-full text-left min-w-[520px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Total Owed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3">{s.name}</td>
                  <td className="px-5 py-3">{s.phone ?? "—"}</td>
                  <td className={`px-5 py-3 font-semibold ${s.totalOwed > 0 ? "text-red-600" : "text-slate-700"}`}>
                    {fmtRs(s.totalOwed)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form onSubmit={addSupplier} className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-500">Name</label>
            <input
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-500">Phone</label>
            <input
              value={supplierPhone}
              onChange={(e) => setSupplierPhone(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-500">Notes</label>
            <input
              value={supplierNotes}
              onChange={(e) => setSupplierNotes(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={supplierBusy}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-lg transition"
          >
            Add Supplier
          </button>
        </form>
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Raw Material Purchases</h2>
        <p className="text-xs text-slate-400 -mt-1 mb-3">
          Purchases go into a shared pool per size + type (e.g. &quot;1.5L Mix&quot;). If more than
          one style shares that pool, allocate it to specific styles below. Sizes with only one
          style (like 6L) are allocated automatically.
        </p>
        <form onSubmit={addPurchase} className="bg-white rounded-2xl shadow p-6 flex flex-col gap-4 mb-4">
          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Supplier</label>
              <select
                value={pSupplierId}
                onChange={(e) => setPSupplierId(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 min-w-[160px]"
              >
                <option value="">Select supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Material For</label>
              <select
                value={pSizeType}
                onChange={(e) => setPSizeType(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 min-w-[180px]"
              >
                <option value="">Select size + type</option>
                {sizeTypeOptions.map((st) => (
                  <option key={`${st.size}__${st.type}`} value={`${st.size}__${st.type}`}>
                    {st.size} {st.type}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Quantity</label>
              <input
                type="number"
                value={pQuantity}
                onChange={(e) => setPQuantity(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 w-28"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Unit Cost (Rs)</label>
              <input
                type="number"
                value={pUnitCost}
                onChange={(e) => setPUnitCost(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 w-28"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Shipping (Rs)</label>
              <input
                type="number"
                value={pShipping}
                onChange={(e) => setPShipping(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 w-28"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Purchase Date</label>
              <input
                type="date"
                value={pDate}
                onChange={(e) => setPDate(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Payment Status</label>
              <div className="flex gap-2">
                {(["PAID", "PARTIAL", "UNPAID"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setPStatus(status)}
                    className={`px-4 py-2 rounded-lg font-semibold text-sm transition ${
                      pStatus === status
                        ? STATUS_COLORS[status]
                        : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
            {pStatus === "PARTIAL" && (
              <div className="flex flex-col gap-1">
                <label className="text-sm text-slate-500">Amount Paid (Rs)</label>
                <input
                  type="number"
                  value={pAmountPaid}
                  onChange={(e) => setPAmountPaid(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 w-32"
                />
              </div>
            )}
            <div className="flex flex-col gap-1">
              <span className="text-sm text-slate-500">Total Cost</span>
              <span className="font-bold text-lg">{fmtRs(totalCost)}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm text-slate-500">Balance Due</span>
              <span className="font-bold text-lg text-red-600">{fmtRs(balanceDue)}</span>
            </div>
            <button
              type="submit"
              disabled={purchaseBusy}
              className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg transition"
            >
              Add Purchase
            </button>
          </div>
          {purchaseError && <p className="text-red-600 text-sm">{purchaseError}</p>}
        </form>

        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-left min-w-[900px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Supplier</th>
                <th className="px-5 py-3">Material For</th>
                <th className="px-5 py-3">Qty</th>
                <th className="px-5 py-3">Unit Cost</th>
                <th className="px-5 py-3">Shipping</th>
                <th className="px-5 py-3">Total</th>
                <th className="px-5 py-3">Paid</th>
                <th className="px-5 py-3">Balance</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {purchases.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3">{new Date(p.date).toLocaleDateString()}</td>
                  <td className="px-5 py-3">{p.supplierName}</td>
                  <td className="px-5 py-3">{p.materialLabel}</td>
                  <td className="px-5 py-3">{p.quantity}</td>
                  <td className="px-5 py-3">{fmtRs(p.unitCost)}</td>
                  <td className="px-5 py-3">{fmtRs(p.shippingCost)}</td>
                  <td className="px-5 py-3 font-semibold">{fmtRs(p.totalCost)}</td>
                  <td className="px-5 py-3">{fmtRs(p.amountPaid)}</td>
                  <td className="px-5 py-3 text-red-600 font-semibold">{fmtRs(p.balanceDue)}</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS_COLORS[p.paymentStatus]}`}>
                      {p.paymentStatus}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {p.balanceDue > 0 && (
                      <button
                        onClick={() => {
                          setPayModal(p);
                          setPayAmount("");
                          setPayNotes("");
                        }}
                        className="text-blue-700 font-medium hover:underline text-sm"
                      >
                        Log Payment
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Raw Material Pool</h2>
        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-left min-w-[640px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="px-5 py-3">Material</th>
                <th className="px-5 py-3">Purchased</th>
                <th className="px-5 py-3">Allocated</th>
                <th className="px-5 py-3">Remaining</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pools.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-slate-400">
                    No raw material purchased yet
                  </td>
                </tr>
              )}
              {pools.map((pool) => (
                <tr key={`${pool.size}__${pool.type}`}>
                  <td className="px-5 py-3">
                    {pool.size} {pool.type}
                  </td>
                  <td className="px-5 py-3">{pool.purchased}</td>
                  <td className="px-5 py-3">{pool.allocated}</td>
                  <td className={`px-5 py-3 font-semibold ${pool.remaining > 0 ? "text-amber-600" : "text-slate-700"}`}>
                    {pool.remaining}
                  </td>
                  <td className="px-5 py-3">
                    {pool.remaining > 0 && pool.styles.length > 1 && (
                      <button
                        onClick={() => openAllocate(pool)}
                        className="text-blue-700 font-medium hover:underline text-sm"
                      >
                        Allocate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Handle Cap</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-4">
          <div className="bg-white rounded-2xl shadow p-6">
            <p className="text-sm text-slate-500 mb-1">Stock</p>
            <p className="text-2xl font-bold text-slate-800">{handleCap?.stock ?? 0}</p>
          </div>
          <div className="bg-white rounded-2xl shadow p-6">
            <p className="text-sm text-slate-500 mb-1">Last Unit Cost</p>
            <p className="text-2xl font-bold text-slate-800">{fmtRs(handleCap?.lastUnitCost ?? 0)}</p>
          </div>
          <div className="bg-white rounded-2xl shadow p-6 flex flex-col gap-2">
            <p className="text-sm text-slate-500">Add-on Price (Rs)</p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={addOnPriceInput}
                onChange={(e) => setAddOnPriceInput(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 w-24"
              />
              <button
                onClick={saveAddOnPrice}
                disabled={addOnSaving}
                className="bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-medium px-4 py-2 rounded-lg transition"
              >
                Save
              </button>
            </div>
          </div>
        </div>

        <form
          onSubmit={addHandleCapPurchase}
          className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end mb-4"
        >
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-500">Supplier</label>
            <select
              value={hcSupplierId}
              onChange={(e) => setHcSupplierId(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 min-w-[160px]"
            >
              <option value="">Select supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-500">Quantity</label>
            <input
              type="number"
              value={hcQuantity}
              onChange={(e) => setHcQuantity(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 w-28"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-500">Unit Cost (Rs)</label>
            <input
              type="number"
              value={hcUnitCost}
              onChange={(e) => setHcUnitCost(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 w-28"
            />
          </div>
          <button
            type="submit"
            disabled={hcBusy}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg transition"
          >
            Add Purchase
          </button>
          {hcError && <p className="text-red-600 text-sm">{hcError}</p>}
        </form>

        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-left min-w-[480px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Supplier</th>
                <th className="px-5 py-3">Qty</th>
                <th className="px-5 py-3">Unit Cost</th>
                <th className="px-5 py-3">Total Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(handleCap?.purchases.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-slate-400">
                    No handle cap purchases yet
                  </td>
                </tr>
              )}
              {handleCap?.purchases.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3">{new Date(p.date).toLocaleDateString()}</td>
                  <td className="px-5 py-3">{p.supplierName}</td>
                  <td className="px-5 py-3">{p.quantity}</td>
                  <td className="px-5 py-3">{fmtRs(p.unitCost)}</td>
                  <td className="px-5 py-3 font-semibold">{fmtRs(p.totalCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Supplier Balance Summary</h2>
        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-left min-w-[560px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="px-5 py-3">Supplier</th>
                <th className="px-5 py-3">Total Purchased</th>
                <th className="px-5 py-3">Total Paid</th>
                <th className="px-5 py-3">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3">{s.name}</td>
                  <td className="px-5 py-3">{fmtRs(s.totalPurchased)}</td>
                  <td className="px-5 py-3">{fmtRs(s.totalPaid)}</td>
                  <td className={`px-5 py-3 font-semibold ${s.totalOwed > 0 ? "text-red-600" : "text-slate-700"}`}>
                    {fmtRs(s.totalOwed)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {payModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 shadow-2xl w-full max-w-md flex flex-col gap-4">
            <h2 className="text-xl font-bold text-slate-800">Log Payment</h2>
            <p className="text-slate-600">
              {payModal.supplierName} — {payModal.materialLabel}
            </p>
            <p className="text-slate-600">
              Balance Due: <span className="font-bold text-red-600">{fmtRs(payModal.balanceDue)}</span>
            </p>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Amount to Pay</label>
              <input
                type="number"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                autoFocus
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Notes</label>
              <input
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-3 mt-2">
              <button onClick={() => setPayModal(null)} className="px-4 py-2 text-slate-500">
                Cancel
              </button>
              <button
                onClick={submitPayment}
                disabled={payBusy || !payAmount || Number(payAmount) <= 0}
                className="bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-lg transition"
              >
                Confirm Payment
              </button>
            </div>
          </div>
        </div>
      )}

      {allocateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 shadow-2xl w-full max-w-md flex flex-col gap-4">
            <h2 className="text-xl font-bold text-slate-800">
              Allocate {allocateModal.size} {allocateModal.type}
            </h2>
            <p className="text-slate-600">
              Remaining in pool:{" "}
              <span className="font-bold text-amber-600">{allocateModal.remaining}</span>
            </p>
            <div className="flex flex-col gap-3">
              {allocateModal.styles.map((style) => (
                <div key={style.id} className="flex items-center justify-between gap-3">
                  <label className="text-slate-700">{style.label}</label>
                  <input
                    type="number"
                    value={allocateValues[style.id] ?? ""}
                    onChange={(e) =>
                      setAllocateValues((prev) => ({ ...prev, [style.id]: e.target.value }))
                    }
                    className="border border-slate-300 rounded-lg px-3 py-2 w-28"
                  />
                </div>
              ))}
            </div>
            {allocateError && <p className="text-red-600 text-sm">{allocateError}</p>}
            <div className="flex justify-end gap-3 mt-2">
              <button onClick={() => setAllocateModal(null)} className="px-4 py-2 text-slate-500">
                Cancel
              </button>
              <button
                onClick={submitAllocate}
                disabled={allocateBusy}
                className="bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-lg transition"
              >
                Confirm Allocation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
