"use client";

import { useEffect, useState, useCallback } from "react";
import StatCard from "@/components/admin/StatCard";
import { fmtRs } from "@/lib/format";

type DashboardData = {
  today: { production: number; salesRevenue: number; expenses: number; bottlesSold: number };
  monthly: {
    productionTotal: number;
    productionBySize: Record<string, number>;
    revenue: number;
    expenses: number;
    rawMaterialCosts: number;
    debtRepayments: number;
    bottlesSold: number;
    netProfit: number;
  };
  balances: {
    outstandingCustomer: number;
    outstandingSupplier: number;
    activeDebtsRemaining: number;
  };
  cashAlerts: {
    id: string;
    workerName: string;
    customerName: string;
    amount: number;
    createdAt: string;
  }[];
  waste: { totalBottles: number; lostProfit: number };
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [clearingId, setClearingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/dashboard");
    if (res.ok) setData(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const downloadBackup = useCallback(async () => {
    const res = await fetch("/api/backup");
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const today = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `justbottles-backup-${today}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, []);

  useEffect(() => {
    if (sessionStorage.getItem("jb_backup_downloaded")) return;
    sessionStorage.setItem("jb_backup_downloaded", "1");
    downloadBackup();
  }, [downloadBackup]);

  async function markCollected(id: string) {
    setClearingId(id);
    try {
      await fetch(`/api/admin/bills/${id}/clear-alert`, { method: "PATCH" });
      await load();
    } finally {
      setClearingId(null);
    }
  }

  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  if (loading || !data) {
    return <p className="text-slate-500 text-lg">Loading dashboard...</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Dashboard</h1>
          <p className="text-slate-500">{todayLabel}</p>
        </div>
        <button
          onClick={downloadBackup}
          className="bg-slate-800 hover:bg-slate-700 text-white font-medium px-5 py-2.5 rounded-lg transition"
        >
          Download Backup Now
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
        <StatCard label="Today's Production" value={`${data.today.production} bottles`} />
        <StatCard label="Today's Bottles Sold" value={`${data.today.bottlesSold}`} />
        <StatCard
          label="Today's Sales Revenue"
          value={fmtRs(data.today.salesRevenue)}
          accent="text-green-700"
        />
        <StatCard
          label="Today's Expenses"
          value={fmtRs(data.today.expenses)}
          accent="text-red-700"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
        <StatCard
          label="Monthly Production"
          value={`${data.monthly.productionTotal} bottles`}
          sub={
            <div className="text-xs text-slate-500 mt-1 flex flex-col gap-0.5">
              {Object.entries(data.monthly.productionBySize).map(([size, qty]) => (
                <span key={size}>
                  {size}: {qty}
                </span>
              ))}
            </div>
          }
        />
        <StatCard label="Monthly Bottles Sold" value={`${data.monthly.bottlesSold}`} />
        <StatCard
          label="Monthly Revenue"
          value={fmtRs(data.monthly.revenue)}
          accent="text-green-700"
        />
        <StatCard
          label="Monthly Expenses"
          value={fmtRs(data.monthly.expenses)}
          accent="text-red-700"
        />
        <StatCard
          label="Net Profit (this month)"
          value={fmtRs(data.monthly.netProfit)}
          accent={data.monthly.netProfit >= 0 ? "text-green-700" : "text-red-700"}
          sub={
            <p className="text-xs text-slate-400 mt-1">
              Revenue − Raw Material Costs − All Expenses − Debt Repayments
            </p>
          }
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <StatCard
          label="Outstanding Customer Balances"
          value={fmtRs(data.balances.outstandingCustomer)}
          accent="text-amber-700"
        />
        <StatCard
          label="Outstanding Supplier Balances"
          value={fmtRs(data.balances.outstandingSupplier)}
          accent="text-amber-700"
        />
        <StatCard
          label="Active Debts Remaining"
          value={fmtRs(data.balances.activeDebtsRemaining)}
          accent="text-amber-700"
        />
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Cash-In-Hand Alerts</h2>
        {data.cashAlerts.length === 0 ? (
          <div className="bg-green-50 border border-green-200 text-green-700 font-medium rounded-xl p-4">
            No pending cash collections
          </div>
        ) : (
          <div className="bg-amber-50 border border-amber-300 rounded-xl divide-y divide-amber-200">
            {data.cashAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-center justify-between px-5 py-4 flex-wrap gap-3"
              >
                <div>
                  <p className="font-semibold text-slate-800">
                    {alert.workerName} — {alert.customerName}
                  </p>
                  <p className="text-sm text-slate-500">
                    {fmtRs(alert.amount)} · {new Date(alert.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => markCollected(alert.id)}
                  disabled={clearingId === alert.id}
                  className="bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-medium px-4 py-2 rounded-lg transition"
                >
                  {clearingId === alert.id ? "..." : "Mark Collected"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800 mb-3">Waste Summary (This Month)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <StatCard label="Bottles Wasted" value={`${data.waste.totalBottles}`} />
          <StatCard
            label="Estimated Lost Profit"
            value={fmtRs(data.waste.lostProfit)}
            accent="text-red-700"
          />
        </div>
      </div>
    </div>
  );
}
