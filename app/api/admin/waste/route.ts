import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { productLabel } from "@/lib/product-label";

export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const productId = searchParams.get("productId");

  const where: Prisma.WasteLogWhereInput = {};
  if (startDate || endDate) {
    where.date = {};
    if (startDate) where.date.gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      where.date.lte = end;
    }
  }
  if (productId) where.productId = productId;

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [logs, products, wasteSales, monthlyWasteLogs, monthlyWasteSales, lastPurchases] =
    await Promise.all([
      prisma.wasteLog.findMany({
        where,
        include: { product: true, worker: { select: { name: true } } },
        orderBy: { date: "desc" },
      }),
      prisma.product.findMany({ orderBy: [{ size: "asc" }, { style: "asc" }, { type: "asc" }] }),
      prisma.wasteSale.findMany({
        include: { product: true },
        orderBy: { date: "desc" },
      }),
      prisma.wasteLog.findMany({
        where: { date: { gte: startOfMonth } },
        include: { product: true },
      }),
      prisma.wasteSale.findMany({
        where: { date: { gte: startOfMonth } },
        include: { product: true },
      }),
      prisma.rawMaterialPurchase.findMany({ orderBy: { purchaseDate: "desc" } }),
    ]);

  const lastUnitCostMap = new Map<string, number>();
  for (const purchase of lastPurchases) {
    const key = `${purchase.size}__${purchase.type}`;
    if (!lastUnitCostMap.has(key)) {
      lastUnitCostMap.set(key, purchase.unitCost);
    }
  }

  const monthlySummaryMap = new Map<string, { product: string; wasted: number; recovered: number }>();
  for (const log of monthlyWasteLogs) {
    const label = productLabel(log.product);
    const entry = monthlySummaryMap.get(label) || { product: label, wasted: 0, recovered: 0 };
    entry.wasted += log.quantity;
    monthlySummaryMap.set(label, entry);
  }
  for (const sale of monthlyWasteSales) {
    const label = productLabel(sale.product);
    const entry = monthlySummaryMap.get(label) || { product: label, wasted: 0, recovered: 0 };
    entry.recovered += sale.recoveredAmount;
    monthlySummaryMap.set(label, entry);
  }

  return NextResponse.json({
    logs: logs.map((l) => ({
      id: l.id,
      date: l.date,
      workerName: l.worker.name,
      size: l.product.size,
      style: l.product.style,
      type: l.product.type,
      quantity: l.quantity,
      notes: l.notes,
    })),
    products: products.map((p) => ({
      id: p.id,
      label: productLabel(p),
      lastUnitCost: lastUnitCostMap.get(`${p.size}__${p.type}`) ?? 0,
    })),
    wasteSales: wasteSales.map((s) => ({
      id: s.id,
      date: s.date,
      productLabel: productLabel(s.product),
      quantity: s.quantity,
      recoveredAmount: s.recoveredAmount,
      notes: s.notes,
    })),
    monthlySummary: Array.from(monthlySummaryMap.values()),
  });
}
