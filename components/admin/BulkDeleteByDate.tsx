"use client";

import { useState } from "react";

export default function BulkDeleteByDate({
  label,
  endpoint,
  onDeleted,
  note,
}: {
  label: string;
  endpoint: string;
  onDeleted: () => void;
  note?: string;
}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function handleDelete() {
    if (!startDate || !endDate) return;
    if (
      !confirm(
        `Delete all ${label} between ${startDate} and ${endDate}? This cannot be undone.${
          note ? ` ${note}` : ""
        }`
      )
    ) {
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(`${endpoint}?startDate=${startDate}&endDate=${endDate}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setMessage(data?.error || "Failed to delete records");
        return;
      }
      const skipped = data?.skippedCount || 0;
      setMessage(
        `Deleted ${data?.deletedCount ?? 0} ${label}.` +
          (skipped > 0 ? ` ${skipped} skipped (balance due).` : "")
      );
      setStartDate("");
      setEndDate("");
      onDeleted();
    } catch {
      setMessage("Failed to delete records");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end border border-red-100">
      <div className="flex flex-col gap-1">
        <label className="text-sm text-slate-500">Delete {label} from</label>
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
      <button
        onClick={handleDelete}
        disabled={busy || !startDate || !endDate}
        className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-lg transition"
      >
        {busy ? "Deleting..." : `Delete ${label} in Range`}
      </button>
      {message && <p className="text-sm text-slate-600">{message}</p>}
    </div>
  );
}
