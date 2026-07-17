"use client";

import { useRouter } from "next/navigation";

export default function InvoiceActions() {
  const router = useRouter();

  return (
    <div className="max-w-xl mx-auto flex justify-between mb-4 print:hidden">
      <button
        onClick={() => router.push("/worker")}
        className="bg-slate-700 hover:bg-slate-600 text-white font-semibold px-5 py-2.5 rounded-lg transition"
      >
        ← Back
      </button>
      <button
        onClick={() => window.print()}
        className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-5 py-2.5 rounded-lg transition"
      >
        🖨️ Print
      </button>
    </div>
  );
}
