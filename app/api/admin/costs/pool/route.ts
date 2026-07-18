import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { variantLabel } from "@/lib/product-label";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [purchases, allocations, products] = await Promise.all([
    prisma.rawMaterialPurchase.findMany({ select: { size: true, type: true, quantity: true } }),
    prisma.rawMaterialAllocation.findMany({ select: { size: true, type: true, quantity: true } }),
    prisma.product.findMany({ where: { isActive: true } }),
  ]);

  const poolMap = new Map<string, { size: string; type: string; purchased: number; allocated: number }>();

  for (const p of purchases) {
    const key = `${p.size}__${p.type}`;
    const entry = poolMap.get(key) || { size: p.size, type: p.type, purchased: 0, allocated: 0 };
    entry.purchased += p.quantity;
    poolMap.set(key, entry);
  }

  for (const a of allocations) {
    const key = `${a.size}__${a.type}`;
    const entry = poolMap.get(key) || { size: a.size, type: a.type, purchased: 0, allocated: 0 };
    entry.allocated += a.quantity;
    poolMap.set(key, entry);
  }

  const pools = Array.from(poolMap.values())
    .map((entry) => {
      const styles = products
        .filter((p) => p.size === entry.size && p.type === entry.type)
        .map((p) => ({ id: p.id, label: variantLabel(p) }));
      return {
        size: entry.size,
        type: entry.type,
        purchased: entry.purchased,
        allocated: entry.allocated,
        remaining: Math.max(entry.purchased - entry.allocated, 0),
        styles,
      };
    })
    .sort((a, b) => a.size.localeCompare(b.size) || a.type.localeCompare(b.type));

  return NextResponse.json(pools);
}
