"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@prisma/client";
import NumberPad from "./NumberPad";
import { productLabel } from "@/lib/product-label";

type CartItem = {
  productId: string;
  label: string;
  pricePerUnit: number;
  quantity: number;
  hasHandleCap: boolean;
  handleCapPrice: number;
};

type Screen = "products" | "customer" | "payment" | "confirm" | "success";
type PaymentMethod = "CASH" | "ONLINE" | "PARTIAL";

export default function SaleFlow({
  products,
  handleCapAddOnPrice,
  onExit,
}: {
  products: Product[];
  handleCapAddOnPrice: number;
  onExit: () => void;
}) {
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>("products");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [pendingProduct, setPendingProduct] = useState<Product | null>(null);
  const [qty, setQty] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [discountMode, setDiscountMode] = useState(false);
  const [hasHandleCap, setHasHandleCap] = useState(false);
  const [billDiscount, setBillDiscount] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [amountPaid, setAmountPaid] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [billResult, setBillResult] = useState<{
    id: string;
    total: number;
    paid: number;
    balance: number;
  } | null>(null);

  const subtotal = cart.reduce(
    (sum, i) => sum + (i.pricePerUnit + (i.hasHandleCap ? i.handleCapPrice : 0)) * i.quantity,
    0
  );
  const billDiscountNum = Math.min(Math.max(Number(billDiscount) || 0, 0), subtotal);
  const total = subtotal - billDiscountNum;
  const paidNum =
    paymentMethod === "CASH" || paymentMethod === "ONLINE" ? total : Number(amountPaid || 0);
  const balance = Math.max(total - paidNum, 0);

  function openProduct(p: Product) {
    setPendingProduct(p);
    setQty("");
    setUnitPrice(String(p.pricePerUnit));
    setDiscountMode(false);
    setHasHandleCap(false);
  }

  function closeOverlay() {
    setPendingProduct(null);
    setQty("");
    setUnitPrice("");
    setDiscountMode(false);
    setHasHandleCap(false);
  }

  function addToCart() {
    const price = Number(unitPrice);
    if (!pendingProduct || !qty || Number(qty) <= 0 || !Number.isFinite(price) || price < 0) return;
    const q = Number(qty);
    const capApplied = pendingProduct.supportsHandleCap && hasHandleCap;
    setCart((prev) => {
      const existing = prev.find(
        (i) =>
          i.productId === pendingProduct.id &&
          i.pricePerUnit === price &&
          i.hasHandleCap === capApplied
      );
      if (existing) {
        return prev.map((i) =>
          i.productId === pendingProduct.id &&
          i.pricePerUnit === price &&
          i.hasHandleCap === capApplied
            ? { ...i, quantity: i.quantity + q }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: pendingProduct.id,
          label: productLabel(pendingProduct),
          pricePerUnit: price,
          quantity: q,
          hasHandleCap: capApplied,
          handleCapPrice: capApplied ? handleCapAddOnPrice : 0,
        },
      ];
    });
    closeOverlay();
  }

  function removeItem(index: number) {
    setCart((prev) => prev.filter((_, i) => i !== index));
  }

  async function submitSale() {
    if (!paymentMethod) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/worker/sale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          paymentMethod,
          amountPaid: paidNum,
          discountAmount: billDiscountNum,
          items: cart.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            pricePerUnit: i.pricePerUnit,
            hasHandleCap: i.hasHandleCap,
            handleCapPrice: i.handleCapPrice,
          })),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Something went wrong. Try again.");
      }
      const bill = await res.json();
      setBillResult({ id: bill.id, total, paid: paidNum, balance });
      setScreen("success");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function newSale() {
    setCart([]);
    setBillDiscount("");
    setCustomerName("");
    setPaymentMethod(null);
    setAmountPaid("");
    setBillResult(null);
    setError("");
    setScreen("products");
    onExit();
  }

  return (
    <div className="h-screen w-screen bg-blue-700 flex flex-col overflow-y-auto">
      <div className="flex items-center justify-between px-8 py-5">
        {screen === "customer" && (
          <button
            onClick={() => setScreen("products")}
            className="text-white text-xl font-semibold bg-blue-800 px-6 py-3 rounded-xl active:scale-95 transition"
          >
            ← Back
          </button>
        )}
        {screen === "payment" && (
          <button
            onClick={() => setScreen("customer")}
            className="text-white text-xl font-semibold bg-blue-800 px-6 py-3 rounded-xl active:scale-95 transition"
          >
            ← Back
          </button>
        )}
        {screen === "confirm" && (
          <button
            onClick={() => setScreen("payment")}
            className="text-white text-xl font-semibold bg-blue-800 px-6 py-3 rounded-xl active:scale-95 transition"
          >
            ← Back
          </button>
        )}
        {screen !== "products" && screen !== "success" ? null : <div />}
        {screen !== "success" && (
          <button
            onClick={onExit}
            className="text-white text-xl font-semibold bg-blue-900 px-6 py-3 rounded-xl active:scale-95 transition"
          >
            ✕ Cancel
          </button>
        )}
      </div>

      {screen === "products" && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <h1 className="text-white text-4xl font-bold text-center mb-4">SALE — Select Products</h1>
          <div className="flex-1 overflow-y-auto px-6 pb-4">
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 max-w-5xl mx-auto">
              {products
                .filter((p) => p.isActive)
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => openProduct(p)}
                    className="relative rounded-2xl bg-white hover:bg-blue-50 active:scale-95 transition shadow-xl p-4 flex flex-col items-center gap-1"
                  >
                    {p.supportsHandleCap && (
                      <span className="absolute top-2 right-2 text-xs bg-blue-100 text-blue-700 font-semibold px-2 py-0.5 rounded-full">
                        Cap
                      </span>
                    )}
                    <span className="text-xl font-bold text-blue-900">{p.size}</span>
                    {p.style && <span className="text-lg text-blue-700">{p.style}</span>}
                    <span className="text-lg text-blue-700">{p.type}</span>
                    <span className="text-2xl font-bold text-green-700 mt-2">
                      Rs {p.pricePerUnit}
                    </span>
                  </button>
                ))}
            </div>
          </div>

          <div className="bg-white border-t-4 border-blue-900 px-6 py-4 flex flex-col gap-2 max-h-64">
            <div className="overflow-y-auto flex flex-col gap-2 max-h-32">
              {cart.length === 0 && (
                <p className="text-slate-400 text-center py-2 text-lg">Cart is empty</p>
              )}
              {cart.map((item, index) => {
                const unitTotal = item.pricePerUnit + (item.hasHandleCap ? item.handleCapPrice : 0);
                return (
                  <div
                    key={index}
                    className="flex items-center justify-between bg-slate-100 rounded-xl px-4 py-2"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">
                        {item.label}
                        {item.hasHandleCap && (
                          <span className="ml-2 text-xs text-blue-700 font-semibold">
                            + Handle Cap
                          </span>
                        )}
                      </p>
                      <p className="text-slate-500 text-sm">
                        {item.quantity} × Rs {unitTotal} = Rs {item.quantity * unitTotal}
                      </p>
                    </div>
                    <button
                      onClick={() => removeItem(index)}
                      className="text-red-600 text-2xl font-bold px-3 active:scale-90 transition"
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
            {cart.length > 0 && (
              <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                <label className="text-slate-500 text-sm font-medium">Discount (Rs)</label>
                <input
                  type="number"
                  value={billDiscount}
                  onChange={(e) => setBillDiscount(e.target.value)}
                  placeholder="0"
                  className="w-24 border border-slate-300 rounded-lg px-2 py-1"
                />
              </div>
            )}
            <div className="flex items-center justify-between pt-2">
              <div>
                {billDiscountNum > 0 && (
                  <p className="text-slate-500 text-sm">
                    Subtotal Rs {subtotal} − Rs {billDiscountNum} discount
                  </p>
                )}
                <span className="text-2xl font-bold text-slate-800">Total: Rs {total}</span>
              </div>
              <button
                onClick={() => setScreen("customer")}
                disabled={cart.length === 0}
                className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xl font-bold px-8 py-4 rounded-2xl active:scale-95 transition"
              >
                Checkout →
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingProduct && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-8 shadow-2xl flex flex-col items-center gap-4 my-auto">
            <h2 className="text-2xl font-bold text-slate-800 text-center">
              {productLabel(pendingProduct)}
            </h2>

            {!discountMode ? (
              <>
                <div className="flex items-center gap-3">
                  <p className="text-slate-500 text-lg">
                    Rs {unitPrice || pendingProduct.pricePerUnit} / unit
                    {Number(unitPrice) !== pendingProduct.pricePerUnit && (
                      <span className="ml-2 text-xs text-green-600 font-semibold">
                        (discounted from Rs {pendingProduct.pricePerUnit})
                      </span>
                    )}
                  </p>
                  <button
                    onClick={() => {
                      setDiscountMode(true);
                      setUnitPrice("");
                    }}
                    className="text-blue-600 text-sm font-semibold underline"
                  >
                    Discount
                  </button>
                </div>
                {pendingProduct.supportsHandleCap && (
                  <label className="flex items-center gap-2 bg-slate-100 rounded-xl px-4 py-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasHandleCap}
                      onChange={(e) => setHasHandleCap(e.target.checked)}
                      className="w-5 h-5"
                    />
                    <span className="text-slate-700 font-semibold">
                      Add handle cap (+Rs {handleCapAddOnPrice})
                    </span>
                  </label>
                )}
                <NumberPad
                  value={qty}
                  onChange={setQty}
                  onConfirm={addToCart}
                  confirmLabel="Add to Cart"
                  confirmDisabled={!qty || Number(qty) <= 0}
                  accentClass="bg-blue-600 hover:bg-blue-500"
                />
              </>
            ) : (
              <>
                <p className="text-slate-500 text-lg">Enter new price per unit</p>
                <NumberPad
                  value={unitPrice}
                  onChange={setUnitPrice}
                  onConfirm={() => setDiscountMode(false)}
                  confirmLabel="Apply Discount"
                  confirmDisabled={!unitPrice || Number(unitPrice) < 0}
                  accentClass="bg-amber-600 hover:bg-amber-500"
                  allowDecimal
                />
              </>
            )}

            <button
              onClick={() => {
                if (discountMode) {
                  setDiscountMode(false);
                  if (!unitPrice) setUnitPrice(String(pendingProduct.pricePerUnit));
                } else {
                  closeOverlay();
                }
              }}
              className="text-slate-500 text-lg font-medium mt-2"
            >
              {discountMode ? "← Back" : "Cancel"}
            </button>
          </div>
        </div>
      )}

      {screen === "customer" && (
        <div className="flex-1 flex flex-col items-center justify-center gap-8 px-8">
          <h1 className="text-white text-4xl font-bold">Customer Name</h1>
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Enter customer name"
            autoFocus
            className="w-full max-w-md rounded-2xl px-6 py-5 text-2xl text-center border-4 border-white focus:outline-none focus:ring-4 focus:ring-blue-300"
          />
          <button
            onClick={() => setScreen("payment")}
            disabled={!customerName.trim()}
            className="bg-white disabled:opacity-40 text-blue-800 text-2xl font-bold px-12 py-5 rounded-2xl active:scale-95 transition shadow-xl"
          >
            Next →
          </button>
        </div>
      )}

      {screen === "payment" && (
        <div className="flex-1 flex flex-col items-center justify-center gap-8 px-8">
          <h1 className="text-white text-4xl font-bold text-center">Payment Method</h1>
          <p className="text-blue-100 text-2xl font-semibold">Total: Rs {total}</p>
          <div className="flex gap-6 flex-wrap justify-center">
            <button
              onClick={() => setPaymentMethod("CASH")}
              className={`w-56 h-40 rounded-3xl bg-green-600 hover:bg-green-500 active:scale-95 transition flex items-center justify-center shadow-2xl ${
                paymentMethod === "CASH" ? "ring-4 ring-white" : ""
              }`}
            >
              <span className="text-3xl font-bold text-white">CASH</span>
            </button>
            <button
              onClick={() => setPaymentMethod("ONLINE")}
              className={`w-56 h-40 rounded-3xl bg-blue-500 hover:bg-blue-400 active:scale-95 transition flex items-center justify-center shadow-2xl ${
                paymentMethod === "ONLINE" ? "ring-4 ring-white" : ""
              }`}
            >
              <span className="text-3xl font-bold text-white">ONLINE</span>
            </button>
            <button
              onClick={() => setPaymentMethod("PARTIAL")}
              className={`w-56 h-40 rounded-3xl bg-amber-500 hover:bg-amber-400 active:scale-95 transition flex items-center justify-center shadow-2xl ${
                paymentMethod === "PARTIAL" ? "ring-4 ring-white" : ""
              }`}
            >
              <span className="text-3xl font-bold text-white">PARTIAL</span>
            </button>
          </div>

          {paymentMethod === "PARTIAL" && (
            <div className="flex flex-col items-center gap-4 bg-blue-800/50 rounded-3xl p-6">
              <p className="text-white text-xl">Enter amount paid</p>
              <NumberPad
                value={amountPaid}
                onChange={setAmountPaid}
                onConfirm={() => setScreen("confirm")}
                confirmLabel="Next →"
                confirmDisabled={Number(amountPaid || 0) <= 0 || Number(amountPaid) > total}
                accentClass="bg-amber-600 hover:bg-amber-500"
              />
              <p className="text-white text-2xl font-bold">Balance Due: Rs {balance}</p>
            </div>
          )}

          {(paymentMethod === "CASH" || paymentMethod === "ONLINE") && (
            <button
              onClick={() => setScreen("confirm")}
              className="bg-white text-blue-800 text-2xl font-bold px-12 py-5 rounded-2xl active:scale-95 transition shadow-xl"
            >
              Next →
            </button>
          )}
        </div>
      )}

      {screen === "confirm" && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6 px-8 overflow-y-auto py-8">
          <h1 className="text-white text-4xl font-bold">Confirm Sale</h1>
          <div className="bg-white rounded-3xl p-8 shadow-2xl w-full max-w-lg flex flex-col gap-3">
            <p className="text-xl">
              <span className="font-semibold">Customer:</span> {customerName}
            </p>
            <div className="border-t border-slate-200 pt-3 flex flex-col gap-1">
              {cart.map((item, index) => {
                const unitTotal = item.pricePerUnit + (item.hasHandleCap ? item.handleCapPrice : 0);
                return (
                  <div key={index} className="flex justify-between text-lg">
                    <span>
                      {item.label}
                      {item.hasHandleCap && " + Handle Cap"} × {item.quantity}
                    </span>
                    <span>Rs {item.quantity * unitTotal}</span>
                  </div>
                );
              })}
            </div>
            <div className="border-t border-slate-200 pt-3 flex flex-col gap-1 text-lg">
              {billDiscountNum > 0 && (
                <>
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal</span>
                    <span>Rs {subtotal}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Discount</span>
                    <span>− Rs {billDiscountNum}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between font-bold text-2xl">
                <span>Total</span>
                <span>Rs {total}</span>
              </div>
              <div className="flex justify-between">
                <span>Payment Method</span>
                <span>{paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span>Amount Paid</span>
                <span>Rs {paidNum}</span>
              </div>
              <div className="flex justify-between font-semibold text-red-600">
                <span>Balance Due</span>
                <span>Rs {balance}</span>
              </div>
            </div>
          </div>
          {error && (
            <p className="text-red-100 text-lg font-semibold bg-red-700/50 px-4 py-2 rounded-xl">
              {error}
            </p>
          )}
          <button
            onClick={submitSale}
            disabled={submitting}
            className="bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white text-2xl font-bold px-12 py-5 rounded-2xl active:scale-95 transition shadow-xl"
          >
            {submitting ? "Submitting..." : "Confirm & Submit"}
          </button>
        </div>
      )}

      {screen === "success" && billResult && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6 px-8">
          <div className="bg-white rounded-3xl p-10 shadow-2xl flex flex-col items-center gap-4 max-w-md w-full">
            <span className="text-7xl">✅</span>
            <p className="text-3xl font-bold text-blue-800">Sale Complete!</p>
            <div className="w-full text-lg flex flex-col gap-1 mt-2">
              <div className="flex justify-between">
                <span>Total</span>
                <span className="font-semibold">Rs {billResult.total}</span>
              </div>
              <div className="flex justify-between">
                <span>Paid</span>
                <span className="font-semibold">Rs {billResult.paid}</span>
              </div>
              <div className="flex justify-between">
                <span>Balance</span>
                <span className="font-semibold">Rs {billResult.balance}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-4">
            <button
              onClick={() => router.push(`/invoice/${billResult.id}`)}
              className="bg-blue-900 hover:bg-blue-950 text-white text-xl font-bold px-8 py-5 rounded-2xl active:scale-95 transition shadow-xl"
            >
              🖨️ Print Invoice
            </button>
            <button
              onClick={newSale}
              className="bg-white text-blue-800 text-xl font-bold px-8 py-5 rounded-2xl active:scale-95 transition shadow-xl"
            >
              New Sale
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
