"use client";

import { useEffect, useState, useCallback } from "react";
import { fmtRs } from "@/lib/format";
import BulkDeleteByDate from "@/components/admin/BulkDeleteByDate";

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
  description: string | null;
  quantity: number;
  unitCost: number;
  shippingCost: number;
  totalCost: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: "PAID" | "PARTIAL" | "UNPAID";
};

type ProductOption = { id: string; size: string; style: string | null; type: string };

type HandleCapPurchaseRow = {
  id: string;
  date: string;
  supplierId: string;
  supplierName: string;
  quantity: number;
  unitCost: number;
  shippingCost: number;
  totalCost: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: "PAID" | "PARTIAL" | "UNPAID";
};

type HandleCapData = {
  purchases: HandleCapPurchaseRow[];
  stock: number;
  lastUnitCost: number;
  addOnPrice: number;
};

type CombinedRow = {
  kind: "material" | "handleCap";
  id: string;
  date: string;
  supplierName: string;
  materialLabel: string;
  quantity: number;
  unitCost: number;
  shippingCost: number;
  totalCost: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: "PAID" | "PARTIAL" | "UNPAID";
};

const HANDLE_CAP_VALUE = "HANDLE_CAP";
const OTHER_VALUE = "OTHER";

const STATUS_COLORS: Record<string, string> = {
  PAID: "bg-green-100 text-green-700",
  PARTIAL: "bg-amber-100 text-amber-700",
  UNPAID: "bg-red-100 text-red-700",
};

export default function CostsPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [handleCap, setHandleCap] = useState<HandleCapData | null>(null);
  const [loading, setLoading] = useState(true);

  const [supplierName, setSupplierName] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");
  const [supplierNotes, setSupplierNotes] = useState("");
  const [supplierBusy, setSupplierBusy] = useState(false);

  const [pSupplierId, setPSupplierId] = useState("");
  const [pMaterial, setPMaterial] = useState("");
  const [pDescription, setPDescription] = useState("");
  const [pQuantity, setPQuantity] = useState("");
  const [pUnitCost, setPUnitCost] = useState("");
  const [pShipping, setPShipping] = useState("0");
  const [pDate, setPDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pStatus, setPStatus] = useState<"PAID" | "PARTIAL" | "UNPAID">("UNPAID");
  const [pAmountPaid, setPAmountPaid] = useState("");
  const [purchaseBusy, setPurchaseBusy] = useState(false);
  const [purchaseError, setPurchaseError] = useState("");

  const [payModal, setPayModal] = useState<CombinedRow | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [payBusy, setPayBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [addOnPriceInput, setAddOnPriceInput] = useState("");
  const [addOnSaving, setAddOnSaving] = useState(false);

  const [balanceModal, setBalanceModal] = useState<Supplier | null>(null);
  const [balanceAmount, setBalanceAmount] = useState("");
  const [balanceNotes, setBalanceNotes] = useState("");
  const [balanceBusy, setBalanceBusy] = useState(false);
  const [balanceError, setBalanceError] = useState("");

  const load = useCallback(async () => {
    const [sRes, pRes, prodRes, hcRes] = await Promise.all([
      fetch("/api/admin/suppliers"),
      fetch("/api/admin/costs/purchases"),
      fetch("/api/admin/products"),
      fetch("/api/admin/handle-cap/purchases"),
    ]);
    if (sRes.ok) setSuppliers(await sRes.json());
    if (pRes.ok) setPurchases(await pRes.json());
    if (prodRes.ok) setProducts(await prodRes.json());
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

  const combinedRows: CombinedRow[] = [
    ...purchases.map((p) => ({
      kind: "material" as const,
      id: p.id,
      date: p.date,
      supplierName: p.supplierName,
      materialLabel: p.materialLabel,
      quantity: p.quantity,
      unitCost: p.unitCost,
      shippingCost: p.shippingCost,
      totalCost: p.totalCost,
      amountPaid: p.amountPaid,
      balanceDue: p.balanceDue,
      paymentStatus: p.paymentStatus,
    })),
    ...(handleCap?.purchases ?? []).map((p) => ({
      kind: "handleCap" as const,
      id: p.id,
      date: p.date,
      supplierName: p.supplierName,
      materialLabel: "Handle Cap",
      quantity: p.quantity,
      unitCost: p.unitCost,
      shippingCost: p.shippingCost,
      totalCost: p.totalCost,
      amountPaid: p.amountPaid,
      balanceDue: p.balanceDue,
      paymentStatus: p.paymentStatus,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const isHandleCapMaterial = pMaterial === HANDLE_CAP_VALUE;
  const isOtherMaterial = pMaterial === OTHER_VALUE;
  const materialCost = (Number(pQuantity) || 0) * (Number(pUnitCost) || 0);
  const shippingAmount = Number(pShipping) || 0;
  const balanceDue = Math.max(
    materialCost -
      (pStatus === "PAID" ? materialCost : pStatus === "UNPAID" ? 0 : Number(pAmountPaid) || 0),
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
    if (!pSupplierId || !pMaterial || !pQuantity || !pUnitCost) {
      setPurchaseError("Fill in supplier, material, quantity and cost");
      return;
    }
    if (isOtherMaterial && !pDescription.trim()) {
      setPurchaseError("Enter a description for this material");
      return;
    }
    setPurchaseBusy(true);
    try {
      const endpoint = isHandleCapMaterial
        ? "/api/admin/handle-cap/purchases"
        : "/api/admin/costs/purchases";
      const [size, type] = isHandleCapMaterial || isOtherMaterial ? [null, null] : pMaterial.split("__");
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: pSupplierId,
          ...(isHandleCapMaterial
            ? {}
            : isOtherMaterial
              ? { size: "Other", description: pDescription.trim() }
              : { size, type }),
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
      setPDescription("");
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
    const endpoint =
      payModal.kind === "handleCap" ? "/api/admin/handle-cap/payments" : "/api/admin/costs/payments";
    await fetch(endpoint, {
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

  async function submitBalance() {
    if (!balanceModal) return;
    const amount = Number(balanceAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setBalanceBusy(true);
    setBalanceError("");
    try {
      const res = await fetch(`/api/admin/suppliers/${balanceModal.id}/balance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, notes: balanceNotes }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to add balance");
      }
      setBalanceModal(null);
      setBalanceAmount("");
      setBalanceNotes("");
      await load();
    } catch (e) {
      setBalanceError(e instanceof Error ? e.message : "Failed to add balance");
    } finally {
      setBalanceBusy(false);
    }
  }

  async function deletePurchase(row: CombinedRow) {
    if (!confirm(`Delete this ${row.materialLabel} purchase? This cannot be undone.`)) return;
    setDeletingId(row.id);
    const endpoint =
      row.kind === "handleCap"
        ? `/api/admin/handle-cap/purchases/${row.id}`
        : `/api/admin/costs/purchases/${row.id}`;
    try {
      const res = await fetch(endpoint, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        alert(data?.error || "Failed to delete purchase");
        return;
      }
      await load();
    } finally {
      setDeletingId(null);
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
                <th className="px-5 py-3">Actions</th>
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
                  <td className="px-5 py-3">
                    <button
                      onClick={() => {
                        setBalanceModal(s);
                        setBalanceAmount("");
                        setBalanceNotes("");
                        setBalanceError("");
                      }}
                      className="text-blue-700 font-medium hover:underline text-sm"
                    >
                      Add Balance
                    </button>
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
        <h2 className="text-xl font-bold text-slate-800 mb-3">Purchases</h2>
        <p className="text-xs text-slate-400 -mt-1 mb-3">
          Raw material is entered in Kg. Shipping cost is recorded as an Expense and never affects
          material cost or the supplier balance. Pick &quot;Others&quot; for anything that doesn&apos;t
          fit a size + type.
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
              <label className="text-sm text-slate-500">Material</label>
              <select
                value={pMaterial}
                onChange={(e) => setPMaterial(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 min-w-[180px]"
              >
                <option value="">Select material</option>
                {sizeTypeOptions.map((st) => (
                  <option key={`${st.size}__${st.type}`} value={`${st.size}__${st.type}`}>
                    {st.size} {st.type}
                  </option>
                ))}
                <option value={HANDLE_CAP_VALUE}>Handle Cap</option>
                <option value={OTHER_VALUE}>Others</option>
              </select>
            </div>
            {isOtherMaterial && (
              <div className="flex flex-col gap-1">
                <label className="text-sm text-slate-500">Description</label>
                <input
                  type="text"
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  placeholder="What is this material?"
                  className="border border-slate-300 rounded-lg px-3 py-2 min-w-[180px]"
                />
              </div>
            )}
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">
                Quantity {isHandleCapMaterial ? "(pcs)" : "(Kg)"}
              </label>
              <input
                type="number"
                value={pQuantity}
                onChange={(e) => setPQuantity(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 w-28"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Cost (Rs)</label>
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
              <span className="text-xs text-slate-400">Added to Expenses, not material cost</span>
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
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-sm text-slate-500">Amount Paid (Rs)</label>
                  <input
                    type="number"
                    value={pAmountPaid}
                    onChange={(e) => setPAmountPaid(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 w-32"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-sm text-slate-500">Balance (Rs)</label>
                  <input
                    type="number"
                    value={balanceDue || ""}
                    onChange={(e) =>
                      setPAmountPaid(String(Math.max(materialCost - (Number(e.target.value) || 0), 0)))
                    }
                    className="border border-slate-300 rounded-lg px-3 py-2 w-32"
                  />
                </div>
              </>
            )}
            <div className="flex flex-col gap-1">
              <span className="text-sm text-slate-500">Material Cost</span>
              <span className="font-bold text-lg">{fmtRs(materialCost)}</span>
            </div>
            {shippingAmount > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-sm text-slate-500">+ Shipping (→ Expenses)</span>
                <span className="font-semibold text-lg text-slate-600">{fmtRs(shippingAmount)}</span>
              </div>
            )}
            {pStatus !== "PARTIAL" && (
              <div className="flex flex-col gap-1">
                <span className="text-sm text-slate-500">Balance Due</span>
                <span className="font-bold text-lg text-red-600">{fmtRs(balanceDue)}</span>
              </div>
            )}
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
                <th className="px-5 py-3">Material</th>
                <th className="px-5 py-3">Qty</th>
                <th className="px-5 py-3">Cost</th>
                <th className="px-5 py-3">Shipping</th>
                <th className="px-5 py-3">Total</th>
                <th className="px-5 py-3">Paid</th>
                <th className="px-5 py-3">Balance</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {combinedRows.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-5 py-6 text-center text-slate-400">
                    No purchases yet
                  </td>
                </tr>
              )}
              {combinedRows.map((p) => (
                <tr key={`${p.kind}-${p.id}`}>
                  <td className="px-5 py-3">{new Date(p.date).toLocaleDateString()}</td>
                  <td className="px-5 py-3">{p.supplierName}</td>
                  <td className="px-5 py-3">{p.materialLabel}</td>
                  <td className="px-5 py-3">
                    {p.quantity} {p.kind === "handleCap" ? "pcs" : "kg"}
                  </td>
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
                  <td className="px-5 py-3 whitespace-nowrap">
                    {p.balanceDue > 0 && (
                      <button
                        onClick={() => {
                          setPayModal(p);
                          setPayAmount("");
                          setPayNotes("");
                        }}
                        className="text-blue-700 font-medium hover:underline text-sm mr-4"
                      >
                        Log Payment
                      </button>
                    )}
                    {p.balanceDue > 0 ? (
                      <span className="text-slate-400 text-sm" title="Settle the balance before deleting">
                        Delete
                      </span>
                    ) : (
                      <button
                        onClick={() => deletePurchase(p)}
                        disabled={deletingId === p.id}
                        className="text-red-600 font-medium hover:underline text-sm disabled:opacity-50"
                      >
                        {deletingId === p.id ? "..." : "Delete"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4">
          <BulkDeleteByDate
            label="purchases"
            endpoint="/api/admin/costs/purchases/bulk"
            note="Purchases with a balance due are always skipped."
            onDeleted={load}
          />
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Handle Cap</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl shadow p-6">
            <p className="text-sm text-slate-500 mb-1">Stock</p>
            <p className="text-2xl font-bold text-slate-800">{handleCap?.stock ?? 0}</p>
          </div>
          <div className="bg-white rounded-2xl shadow p-6">
            <p className="text-sm text-slate-500 mb-1">Last Unit Cost</p>
            <p className="text-2xl font-bold text-slate-800">{fmtRs(handleCap?.lastUnitCost ?? 0)}</p>
          </div>
          <div className="bg-white rounded-2xl shadow p-6 flex flex-col gap-2">
            <p className="text-sm text-slate-500">Handle Cap Rate (Rs, charged per bottle at sale)</p>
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
        <p className="text-xs text-slate-400 mt-2">
          Log a Handle Cap purchase using the Purchases form above by selecting &quot;Handle
          Cap&quot; as the material.
        </p>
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

      {balanceModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 shadow-2xl w-full max-w-md flex flex-col gap-4">
            <h2 className="text-xl font-bold text-slate-800">Add Balance</h2>
            <p className="text-slate-600">{balanceModal.name}</p>
            <p className="text-slate-600">
              Current Owed: <span className="font-bold text-red-600">{fmtRs(balanceModal.totalOwed)}</span>
            </p>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Amount to Add (Rs)</label>
              <input
                type="number"
                value={balanceAmount}
                onChange={(e) => setBalanceAmount(e.target.value)}
                autoFocus
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Notes</label>
              <input
                value={balanceNotes}
                onChange={(e) => setBalanceNotes(e.target.value)}
                placeholder="What is this balance for?"
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            {balanceError && <p className="text-red-600 text-sm">{balanceError}</p>}
            <div className="flex justify-end gap-3 mt-2">
              <button onClick={() => setBalanceModal(null)} className="px-4 py-2 text-slate-500">
                Cancel
              </button>
              <button
                onClick={submitBalance}
                disabled={balanceBusy || !balanceAmount || Number(balanceAmount) <= 0}
                className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-lg transition"
              >
                Add Balance
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
