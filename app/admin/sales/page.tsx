"use client";

import { Fragment, useEffect, useState, useCallback } from "react";
import type { Product } from "@prisma/client";
import { fmtRs } from "@/lib/format";
import StatCard from "@/components/admin/StatCard";
import SaleFlow from "@/components/worker/SaleFlow";
import BulkDeleteByDate from "@/components/admin/BulkDeleteByDate";
import CustomerBalanceGroups from "@/components/admin/CustomerBalanceGroups";

type BillItem = {
  productLabel: string;
  quantity: number;
  pricePerUnit: number;
  hasHandleCap: boolean;
  handleCapPrice: number;
  subtotal: number;
};

type Bill = {
  id: string;
  date: string;
  customerName: string;
  itemCount: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: "CASH" | "ONLINE" | "PARTIAL";
  amountPaid: number;
  balanceDue: number;
  workerName: string;
  items: BillItem[];
};

type CustomerBalance = {
  id: string;
  customerName: string;
  totalBilled: number;
  totalPaid: number;
  balanceDue: number;
};

export default function SalesPage() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [customerBalances, setCustomerBalances] = useState<CustomerBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [customer, setCustomer] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [showSale, setShowSale] = useState(false);
  const [saleProducts, setSaleProducts] = useState<Product[]>([]);
  const [handleCapAddOnPrice, setHandleCapAddOnPrice] = useState(0);

  const [payModal, setPayModal] = useState<Bill | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState("");

  useEffect(() => {
    fetch("/api/admin/products")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Product[]) => setSaleProducts(data.filter((p) => p.isActive)));
    fetch("/api/admin/handle-cap/purchases")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setHandleCapAddOnPrice(data.addOnPrice));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (paymentMethod) params.set("paymentMethod", paymentMethod);
    if (customer) params.set("customer", customer);
    const res = await fetch(`/api/admin/sales?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setBills(data.bills);
      setCustomerBalances(data.customerBalances);
    }
    setLoading(false);
  }, [startDate, endDate, paymentMethod, customer]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  async function deleteBill(id: string) {
    if (!confirm("Delete this sale? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/sales/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        alert(data?.error || "Failed to delete sale");
        return;
      }
      await load();
    } finally {
      setDeletingId(null);
    }
  }

  async function submitPayment() {
    if (!payModal) return;
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setPayBusy(true);
    setPayError("");
    try {
      const res = await fetch("/api/admin/sales/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billId: payModal.id, amount, notes: payNotes }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to log payment");
      }
      setPayModal(null);
      setPayAmount("");
      setPayNotes("");
      await load();
    } catch (e) {
      setPayError(e instanceof Error ? e.message : "Failed to log payment");
    } finally {
      setPayBusy(false);
    }
  }

  const bottlesSold = bills.reduce(
    (sum, bill) => sum + bill.items.reduce((s, item) => s + item.quantity, 0),
    0
  );
  const revenue = bills.reduce((sum, bill) => sum + bill.totalAmount, 0);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-slate-800">Sales</h1>
        <button
          onClick={() => setShowSale(true)}
          className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-5 py-2.5 rounded-lg transition"
        >
          + New Sale
        </button>
      </div>

      {showSale && (
        <div className="fixed inset-0 z-50">
          <SaleFlow
            products={saleProducts}
            handleCapAddOnPrice={handleCapAddOnPrice}
            onExit={() => {
              setShowSale(false);
              load();
            }}
          />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <StatCard label="Bills" value={`${bills.length}`} />
        <StatCard label="Bottles Sold" value={`${bottlesSold}`} />
        <StatCard label="Revenue" value={fmtRs(revenue)} accent="text-green-700" />
      </div>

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
          <label className="text-sm text-slate-500">Payment Method</label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          >
            <option value="">All</option>
            <option value="CASH">CASH</option>
            <option value="ONLINE">ONLINE</option>
            <option value="PARTIAL">PARTIAL</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Customer</label>
          <input
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
            placeholder="Search customer..."
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        {(startDate || endDate || paymentMethod || customer) && (
          <button
            onClick={() => {
              setStartDate("");
              setEndDate("");
              setPaymentMethod("");
              setCustomer("");
            }}
            className="text-slate-500 text-sm font-medium hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow overflow-x-auto">
        <table className="w-full text-left min-w-[820px]">
          <thead className="bg-slate-50 text-slate-500 text-sm">
            <tr>
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Customer</th>
              <th className="px-5 py-3">Items</th>
              <th className="px-5 py-3">Total</th>
              <th className="px-5 py-3">Method</th>
              <th className="px-5 py-3">Paid</th>
              <th className="px-5 py-3">Balance</th>
              <th className="px-5 py-3">Worker</th>
              <th className="px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && (
              <tr>
                <td colSpan={9} className="px-5 py-6 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            )}
            {!loading && bills.length === 0 && (
              <tr>
                <td colSpan={9} className="px-5 py-6 text-center text-slate-400">
                  No sales found
                </td>
              </tr>
            )}
            {!loading &&
              bills.map((bill) => (
                <Fragment key={bill.id}>
                  <tr
                    key={bill.id}
                    onClick={() => setExpanded(expanded === bill.id ? null : bill.id)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="px-5 py-3">{new Date(bill.date).toLocaleString()}</td>
                    <td className="px-5 py-3">{bill.customerName}</td>
                    <td className="px-5 py-3">{bill.itemCount} products</td>
                    <td className="px-5 py-3 font-semibold">
                      {fmtRs(bill.totalAmount)}
                      {bill.discountAmount > 0 && (
                        <span className="block text-xs text-green-700 font-normal">
                          {fmtRs(bill.discountAmount)} off
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">{bill.paymentMethod}</td>
                    <td className="px-5 py-3">{fmtRs(bill.amountPaid)}</td>
                    <td className={`px-5 py-3 font-semibold ${bill.balanceDue > 0 ? "text-red-600" : "text-slate-700"}`}>
                      {fmtRs(bill.balanceDue)}
                    </td>
                    <td className="px-5 py-3">{bill.workerName}</td>
                    <td
                      className="px-5 py-3 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <a
                        href={`/invoice/${bill.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-700 font-medium hover:underline text-sm mr-4"
                      >
                        Print
                      </a>
                      {bill.balanceDue > 0 && (
                        <button
                          onClick={() => {
                            setPayModal(bill);
                            setPayAmount("");
                            setPayNotes("");
                            setPayError("");
                          }}
                          className="text-green-700 font-medium hover:underline text-sm mr-4"
                        >
                          Log Payment
                        </button>
                      )}
                      {bill.balanceDue > 0 ? (
                        <span className="text-slate-400 text-sm" title="Settle the balance before deleting">
                          Delete
                        </span>
                      ) : (
                        <button
                          onClick={() => deleteBill(bill.id)}
                          disabled={deletingId === bill.id}
                          className="text-red-600 font-medium hover:underline text-sm disabled:opacity-50"
                        >
                          {deletingId === bill.id ? "..." : "Delete"}
                        </button>
                      )}
                    </td>
                  </tr>
                  {expanded === bill.id && (
                    <tr key={`${bill.id}-detail`} className="bg-slate-50">
                      <td colSpan={9} className="px-5 py-4">
                        <table className="w-full text-sm">
                          <thead className="text-slate-500">
                            <tr>
                              <th className="text-left py-1">Product</th>
                              <th className="text-left py-1">Qty</th>
                              <th className="text-left py-1">Price</th>
                              <th className="text-left py-1">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody>
                            {bill.items.map((item, idx) => (
                              <tr key={idx}>
                                <td className="py-1">
                                  {item.productLabel}
                                  {item.hasHandleCap && (
                                    <span className="text-xs text-blue-700"> + Handle Cap</span>
                                  )}
                                </td>
                                <td className="py-1">{item.quantity}</td>
                                <td className="py-1">
                                  {fmtRs(item.pricePerUnit + item.handleCapPrice)}
                                </td>
                                <td className="py-1">{fmtRs(item.subtotal)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
          </tbody>
        </table>
      </div>

      <CustomerBalanceGroups />

      <BulkDeleteByDate
        label="sales"
        endpoint="/api/admin/sales/bulk"
        note="Sales with a balance due are always skipped."
        onDeleted={load}
      />

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Customer Balances</h2>
        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-left min-w-[520px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Total Billed</th>
                <th className="px-5 py-3">Total Paid</th>
                <th className="px-5 py-3">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customerBalances.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3">{c.customerName}</td>
                  <td className="px-5 py-3">{fmtRs(c.totalBilled)}</td>
                  <td className="px-5 py-3">{fmtRs(c.totalPaid)}</td>
                  <td className={`px-5 py-3 font-semibold ${c.balanceDue > 0 ? "text-red-600" : "text-slate-700"}`}>
                    {fmtRs(c.balanceDue)}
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
            <p className="text-slate-600">{payModal.customerName}</p>
            <p className="text-slate-600">
              Balance Due: <span className="font-bold text-red-600">{fmtRs(payModal.balanceDue)}</span>
            </p>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-slate-500">Amount Received</label>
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
            {payError && <p className="text-red-600 text-sm">{payError}</p>}
            <div className="flex justify-end gap-3 mt-2">
              <button onClick={() => setPayModal(null)} className="px-4 py-2 text-slate-500">
                Cancel
              </button>
              <button
                onClick={submitPayment}
                disabled={
                  payBusy || !payAmount || Number(payAmount) <= 0 || Number(payAmount) > payModal.balanceDue
                }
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
