"use client";

import { useEffect, useState, useCallback } from "react";
import { fmtRs } from "@/lib/format";

type GroupBill = {
  id: string;
  customerName: string;
  date: string;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  groupId: string | null;
};

type Group = {
  id: string;
  name: string;
  createdAt: string;
  billIds: string[];
};

export default function CustomerBalanceGroups() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [bills, setBills] = useState<GroupBill[]>([]);
  const [loading, setLoading] = useState(true);

  const [addingGroup, setAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [groupBusy, setGroupBusy] = useState(false);

  const [addSaleFor, setAddSaleFor] = useState<string | null>(null);
  const [addSaleSearch, setAddSaleSearch] = useState("");
  const [busyBillId, setBusyBillId] = useState<string | null>(null);

  const [payModal, setPayModal] = useState<{ groupId: string; name: string; balance: number } | null>(
    null
  );
  const [payAmount, setPayAmount] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState("");

  const load = useCallback(async () => {
    const [gRes, bRes] = await Promise.all([
      fetch("/api/admin/sales/groups"),
      fetch("/api/admin/sales"),
    ]);
    if (gRes.ok) setGroups(await gRes.json());
    if (bRes.ok) {
      const data = await bRes.json();
      setBills(data.bills);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const billMap = new Map(bills.map((b) => [b.id, b]));

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setGroupBusy(true);
    try {
      await fetch("/api/admin/sales/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newGroupName.trim() }),
      });
      setNewGroupName("");
      setAddingGroup(false);
      await load();
    } finally {
      setGroupBusy(false);
    }
  }

  async function deleteGroup(id: string) {
    if (!confirm("Remove this section? Its sales stay recorded, they just won't be grouped anymore.")) {
      return;
    }
    setGroupBusy(true);
    try {
      await fetch(`/api/admin/sales/groups/${id}`, { method: "DELETE" });
      await load();
    } finally {
      setGroupBusy(false);
    }
  }

  async function addBillToGroup(billId: string, groupId: string) {
    setBusyBillId(billId);
    try {
      await fetch(`/api/admin/sales/${billId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupId }),
      });
      setAddSaleFor(null);
      setAddSaleSearch("");
      await load();
    } finally {
      setBusyBillId(null);
    }
  }

  async function removeBillFromGroup(billId: string) {
    setBusyBillId(billId);
    try {
      await fetch(`/api/admin/sales/${billId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupId: null }),
      });
      await load();
    } finally {
      setBusyBillId(null);
    }
  }

  async function submitGroupPayment() {
    if (!payModal) return;
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setPayBusy(true);
    setPayError("");
    try {
      const res = await fetch(`/api/admin/sales/groups/${payModal.groupId}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, notes: payNotes }),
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

  if (loading) return null;

  const ungroupedBills = bills.filter((b) => !b.groupId);

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Customer Balance Tracker</h2>
          <p className="text-xs text-slate-400">
            Manually group sales under one customer (handy when a name gets typed differently
            across visits) and log one payment against the total.
          </p>
        </div>
        {!addingGroup && (
          <button
            onClick={() => setAddingGroup(true)}
            className="bg-blue-600 hover:bg-blue-500 text-white font-semibold w-9 h-9 rounded-full text-xl leading-none transition"
            title="New customer section"
          >
            +
          </button>
        )}
      </div>

      {addingGroup && (
        <form onSubmit={createGroup} className="bg-white rounded-2xl shadow p-4 flex gap-3 items-end mb-4">
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-sm text-slate-500">Customer name</label>
            <input
              autoFocus
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={groupBusy || !newGroupName.trim()}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-lg transition"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => {
              setAddingGroup(false);
              setNewGroupName("");
            }}
            className="px-4 py-2 text-slate-500"
          >
            Cancel
          </button>
        </form>
      )}

      {groups.length === 0 && !addingGroup && (
        <p className="text-slate-400 text-sm bg-white rounded-2xl shadow p-6">
          No customer sections yet — click + to start tracking a customer&apos;s running balance.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {groups.map((group) => {
          const groupBills = group.billIds
            .map((id) => billMap.get(id))
            .filter((b): b is GroupBill => !!b)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          const totalBalance = groupBills.reduce((sum, b) => sum + b.balanceDue, 0);
          const filteredUngrouped = ungroupedBills.filter((b) =>
            b.customerName.toLowerCase().includes(addSaleSearch.toLowerCase())
          );

          return (
            <div key={group.id} className="bg-white rounded-2xl shadow p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-slate-800">{group.name}</h3>
                <button
                  onClick={() => deleteGroup(group.id)}
                  disabled={groupBusy}
                  className="text-slate-400 hover:text-red-600 text-sm"
                  title="Remove section"
                >
                  ✕
                </button>
              </div>

              {groupBills.length === 0 && (
                <p className="text-slate-400 text-sm">No sales added yet</p>
              )}
              {groupBills.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2 text-sm"
                >
                  <div>
                    <p className="text-slate-700">
                      {new Date(b.date).toLocaleDateString()} · {b.customerName}
                    </p>
                    <p className="text-slate-500">
                      {fmtRs(b.totalAmount)}
                      {b.balanceDue > 0 && (
                        <span className="text-red-600 font-semibold"> · {fmtRs(b.balanceDue)} due</span>
                      )}
                    </p>
                  </div>
                  <button
                    onClick={() => removeBillFromGroup(b.id)}
                    disabled={busyBillId === b.id}
                    className="text-slate-400 hover:text-red-600 px-2"
                    title="Remove from section"
                  >
                    ×
                  </button>
                </div>
              ))}

              <div className="relative">
                <button
                  onClick={() => {
                    setAddSaleFor(addSaleFor === group.id ? null : group.id);
                    setAddSaleSearch("");
                  }}
                  className="text-blue-700 font-medium text-sm hover:underline"
                >
                  + Add Sale
                </button>
                {addSaleFor === group.id && (
                  <div className="absolute z-10 mt-2 w-80 max-w-[90vw] bg-white border border-slate-200 rounded-xl shadow-xl p-3 flex flex-col gap-2">
                    <input
                      autoFocus
                      value={addSaleSearch}
                      onChange={(e) => setAddSaleSearch(e.target.value)}
                      placeholder="Search customer..."
                      className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    />
                    <div className="max-h-64 overflow-y-auto flex flex-col gap-1">
                      {filteredUngrouped.length === 0 && (
                        <p className="text-slate-400 text-sm px-1 py-2">No matching sales</p>
                      )}
                      {filteredUngrouped.map((b) => (
                        <button
                          key={b.id}
                          onClick={() => addBillToGroup(b.id, group.id)}
                          disabled={busyBillId === b.id}
                          className="text-left px-2 py-2 rounded-lg hover:bg-slate-100 text-sm disabled:opacity-50"
                        >
                          <span className="font-medium text-slate-700">{b.customerName}</span>
                          <span className="text-slate-500">
                            {" "}
                            — {new Date(b.date).toLocaleDateString()} — {fmtRs(b.totalAmount)}
                            {b.balanceDue > 0 && (
                              <span className="text-red-600"> ({fmtRs(b.balanceDue)} due)</span>
                            )}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">Remaining Balance</p>
                  <p
                    className={`font-bold text-lg ${
                      totalBalance > 0 ? "text-red-600" : "text-slate-700"
                    }`}
                  >
                    {fmtRs(totalBalance)}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setPayModal({ groupId: group.id, name: group.name, balance: totalBalance });
                    setPayAmount("");
                    setPayNotes("");
                    setPayError("");
                  }}
                  disabled={totalBalance <= 0}
                  className="bg-green-600 hover:bg-green-500 disabled:opacity-40 text-white font-semibold px-4 py-2 rounded-lg text-sm transition"
                >
                  Log Payment
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {payModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 shadow-2xl w-full max-w-md flex flex-col gap-4">
            <h2 className="text-xl font-bold text-slate-800">Log Payment</h2>
            <p className="text-slate-600">{payModal.name}</p>
            <p className="text-slate-600">
              Balance Due: <span className="font-bold text-red-600">{fmtRs(payModal.balance)}</span>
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
                onClick={submitGroupPayment}
                disabled={
                  payBusy || !payAmount || Number(payAmount) <= 0 || Number(payAmount) > payModal.balance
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
