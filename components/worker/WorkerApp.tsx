"use client";

import { useState } from "react";
import type { Product } from "@prisma/client";
import ProductionFlow from "./ProductionFlow";
import WasteFlow from "./WasteFlow";
import SaleFlow from "./SaleFlow";

type Flow = "production" | "waste" | "sale" | null;

export default function WorkerApp({
  workerName,
  products,
  handleCapAddOnPrice,
}: {
  workerName: string;
  products: Product[];
  handleCapAddOnPrice: number;
}) {
  const [flow, setFlow] = useState<Flow>(null);

  if (flow === "production") {
    return <ProductionFlow products={products} onExit={() => setFlow(null)} />;
  }
  if (flow === "waste") {
    return <WasteFlow products={products} onExit={() => setFlow(null)} />;
  }
  if (flow === "sale") {
    return (
      <SaleFlow
        products={products}
        handleCapAddOnPrice={handleCapAddOnPrice}
        onExit={() => setFlow(null)}
      />
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-900">
      <div className="flex items-center justify-between px-8 py-5">
        <span className="text-white text-2xl font-bold">JustBottles</span>
        <span className="text-white text-xl font-medium">{workerName}</span>
      </div>
      <div className="flex-1 flex flex-col sm:flex-row gap-4 p-4">
        <button
          onClick={() => setFlow("production")}
          className="flex-1 rounded-3xl bg-green-600 hover:bg-green-500 active:scale-[0.98] transition flex flex-col items-center justify-center gap-6 shadow-2xl"
        >
          <span className="text-8xl">🏭</span>
          <span className="text-white text-4xl font-bold">PRODUCTION</span>
        </button>
        <button
          onClick={() => setFlow("waste")}
          className="flex-1 rounded-3xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] transition flex flex-col items-center justify-center gap-6 shadow-2xl"
        >
          <span className="text-8xl">🗑️</span>
          <span className="text-white text-4xl font-bold">WASTE</span>
        </button>
        <button
          onClick={() => setFlow("sale")}
          className="flex-1 rounded-3xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] transition flex flex-col items-center justify-center gap-6 shadow-2xl"
        >
          <span className="text-8xl">🛒</span>
          <span className="text-white text-4xl font-bold">SALE</span>
        </button>
      </div>
    </div>
  );
}
