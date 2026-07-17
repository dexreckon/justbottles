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
  productLabel: string;
  quantity: number;
  unitCost: number;
  shippingCost: number;
  totalCost: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: "PAID" | "PARTIAL" | "UNPAID";
};

type ProductOption = { id: string; size: string; style: string | null; type: string };

const STATUS_COLORS: Record<string, string> = {
  PAID: "bg-green-100 text-green-700",
  PARTIAL: "bg-amber-100 text-amber-700",
  UNPAID: "bg-red-100 text-red-700",
};

export default function CostsPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [supplierName, setSupplierName] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");
  const [supplierNotes, setSupplierNotes] = useState("");
  const [supplierBusy, setSupplierBusy] = useState(false);

  const [pSupplierId, setPSupplierId] = useState("");
  const [pProductId, setPProductId] = useState("");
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

  const load = useCallback(async () => {
    const [sRes, pRes, prodRes] = await Promise.all([
      fetch("/api/admin/suppliers"),
      fetch("/api/admin/costs/purchases"),
      fetch("/api/admin/products"),
    ]);
    if (sRes.ok) setSuppliers(await sRes.json());
    if (pRes.ok) setPurchases(await pRes.json());
    if (prodRes.ok) setProducts(await prodRes.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
    if (!pSupplierId || !pProductId || !pQuantity || !pUnitCost) {
      setPurchaseError("Fill in supplier, product, quantity and unit cost");
      return;
    }
    setPurchaseBusy(true);
    try {
      const res = await fetch("/api/admin/costs/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: pSupplierId,
          productId: pProductId,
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
                value={pProductId}
                onChange={(e) => setPProductId(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 min-w-[180px]"
              >
                <option value="">Select product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.style ? `${p.size} ${p.style} ${p.type}` : `${p.size} ${p.type}`}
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
                  <td className="px-5 py-3">{p.productLabel}</td>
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
              {payModal.supplierName} — {payModal.productLabel}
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
    </div>
  );
}
