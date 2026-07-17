"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/production", label: "Production" },
  { href: "/admin/costs", label: "Costs" },
  { href: "/admin/sales", label: "Sales" },
  { href: "/admin/expenses", label: "Expenses" },
  { href: "/admin/debts", label: "Debts" },
  { href: "/admin/waste", label: "Waste" },
  { href: "/admin/workers", label: "Workers" },
];

export default function Sidebar({ adminName }: { adminName: string }) {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-slate-900 text-white flex flex-col z-40">
      <div className="px-6 py-6 border-b border-slate-800">
        <span className="text-2xl font-bold">JustBottles</span>
      </div>
      <nav className="flex-1 py-4 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname?.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`block px-6 py-3 text-lg font-medium transition ${
                active
                  ? "bg-slate-800 text-white border-l-4 border-blue-500"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="px-6 py-4 border-t border-slate-800">
        <p className="text-sm text-slate-400 mb-3">
          Logged in as: <span className="text-white font-medium">{adminName}</span> (Admin)
        </p>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="w-full bg-red-600 hover:bg-red-500 text-white font-semibold py-2 rounded-lg transition"
        >
          Sign Out
        </button>
      </div>
    </aside>
  );
}
