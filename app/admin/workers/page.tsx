"use client";

import { useEffect, useState, useCallback } from "react";

type User = {
  id: string;
  name: string;
  username: string;
  role: "ADMIN" | "WORKER";
  createdAt: string;
};

export default function WorkersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"WORKER" | "ADMIN">("WORKER");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [usersRes, sessionRes] = await Promise.all([
      fetch("/api/admin/users"),
      fetch("/api/auth/session"),
    ]);
    if (usersRes.ok) setUsers(await usersRes.json());
    if (sessionRes.ok) {
      const session = await sessionRes.json();
      setCurrentUserId(session?.user?.id ?? null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addWorker(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim() || !username.trim() || password.length < 4) {
      setError("Fill in name, username and a password of at least 4 characters");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add user");
        return;
      }
      setName("");
      setUsername("");
      setPassword("");
      setRole("WORKER");
      await load();
    } catch {
      setError("Failed to add user");
    } finally {
      setBusy(false);
    }
  }

  async function deleteUser(id: string) {
    setDeletingId(id);
    await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
    setDeletingId(null);
    await load();
  }

  if (loading) return <p className="text-slate-500 text-lg">Loading workers...</p>;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold text-slate-800">Workers</h1>

      <div className="bg-white rounded-2xl shadow overflow-x-auto">
        <table className="w-full text-left min-w-[560px]">
          <thead className="bg-slate-50 text-slate-500 text-sm">
            <tr>
              <th className="px-5 py-3">Name</th>
              <th className="px-5 py-3">Username</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3">Created</th>
              <th className="px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-5 py-3">{u.name}</td>
                <td className="px-5 py-3">{u.username}</td>
                <td className="px-5 py-3">
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded-full ${
                      u.role === "ADMIN" ? "bg-blue-100 text-blue-700" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="px-5 py-3">{new Date(u.createdAt).toLocaleDateString()}</td>
                <td className="px-5 py-3">
                  {u.id !== currentUserId ? (
                    <button
                      onClick={() => deleteUser(u.id)}
                      disabled={deletingId === u.id}
                      className="text-red-600 font-medium hover:underline text-sm disabled:opacity-50"
                    >
                      {deletingId === u.id ? "Deleting..." : "Delete"}
                    </button>
                  ) : (
                    <span className="text-slate-300 text-sm">You</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={addWorker} className="bg-white rounded-2xl shadow p-6 flex flex-wrap gap-4 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Password</label>
          <input
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-slate-500">Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "WORKER" | "ADMIN")}
            className="border border-slate-300 rounded-lg px-3 py-2"
          >
            <option value="WORKER">WORKER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg transition"
        >
          Add User
        </button>
        {error && <p className="text-red-600 text-sm">{error}</p>}
      </form>
    </div>
  );
}
