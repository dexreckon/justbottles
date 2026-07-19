"use client";

import { useState } from "react";
import type { Product } from "@prisma/client";
import NumberPad from "./NumberPad";
import { variantLabel } from "@/lib/product-label";

const SIZES = ["500ml", "1.5L", "6L"];

export default function ProductionFlow({
  products,
  onExit,
}: {
  products: Product[];
  onExit: () => void;
}) {
  const [step, setStep] = useState<"size" | "variant" | "quantity" | "success">("size");
  const [size, setSize] = useState<string | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [qty, setQty] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const variants = size ? products.filter((p) => p.size === size && p.isActive) : [];

  async function submit() {
    if (!product || !qty || Number(qty) <= 0) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/worker/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, quantity: Number(qty) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Something went wrong. Try again.");
      }
      setStep("success");
      setTimeout(onExit, 1200);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="h-screen w-screen bg-green-700 flex flex-col overflow-y-auto">
      <div className="flex items-center justify-between px-8 py-5">
        {step === "variant" || step === "quantity" ? (
          <button
            onClick={() => setStep(step === "quantity" ? "variant" : "size")}
            className="text-white text-xl font-semibold bg-green-800 px-6 py-3 rounded-xl active:scale-95 transition"
          >
            ← Back
          </button>
        ) : (
          <div />
        )}
        {step !== "success" && (
          <button
            onClick={onExit}
            className="text-white text-xl font-semibold bg-green-900 px-6 py-3 rounded-xl active:scale-95 transition"
          >
            ✕ Cancel
          </button>
        )}
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-8 px-8 py-8 transition-all duration-300">
        {step === "size" && (
          <>
            <h1 className="text-white text-5xl font-bold mb-4">PRODUCTION — Select Size</h1>
            <div className="flex gap-6 flex-wrap justify-center">
              {SIZES.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setSize(s);
                    setStep("variant");
                  }}
                  className="w-64 h-64 rounded-3xl bg-white hover:bg-green-50 active:scale-95 transition flex items-center justify-center shadow-2xl"
                >
                  <span className="text-5xl font-bold text-green-800">{s}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === "variant" && (
          <>
            <h1 className="text-white text-5xl font-bold mb-4">{size} — Select Variant</h1>
            <div className="grid grid-cols-2 gap-6">
              {variants.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setProduct(p);
                    setStep("quantity");
                  }}
                  className="w-56 h-40 rounded-3xl bg-white hover:bg-green-50 active:scale-95 transition flex items-center justify-center shadow-2xl px-4"
                >
                  <span className="text-3xl font-bold text-green-800 text-center">
                    {variantLabel(p)}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === "quantity" && product && (
          <>
            <h1 className="text-white text-4xl font-bold mb-2 text-center">
              {size} {variantLabel(product)}
            </h1>
            <p className="text-green-100 text-xl mb-2">Enter quantity produced</p>
            <NumberPad
              value={qty}
              onChange={setQty}
              onConfirm={submit}
              confirmLabel={submitting ? "Saving..." : "Confirm"}
              confirmDisabled={!qty || Number(qty) <= 0 || submitting}
              accentClass="bg-green-900 hover:bg-green-950"
            />
            {error && <p className="text-red-100 text-lg font-semibold bg-red-700/50 px-4 py-2 rounded-xl">{error}</p>}
          </>
        )}

        {step === "success" && (
          <div className="bg-white rounded-3xl px-16 py-12 shadow-2xl flex flex-col items-center gap-4 animate-[pulse_0.3s]">
            <span className="text-7xl">✅</span>
            <p className="text-3xl font-bold text-green-800">Production Logged!</p>
          </div>
        )}
      </div>
    </div>
  );
}
