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
  const workerId = searchParams.get("workerId");
  const page = Math.max(Number(searchParams.get("page") || "1"), 1);
  const pageSize = 20;

  const where: Prisma.ProductionLogWhereInput = {};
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
  if (workerId) where.workerId = workerId;

  const [logs, total, products, workers, allLogs] = await Promise.all([
    prisma.productionLog.findMany({
      where,
      include: { product: true, worker: { select: { id: true, name: true } } },
      orderBy: { date: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.productionLog.count({ where }),
    prisma.product.findMany({ orderBy: [{ size: "asc" }, { style: "asc" }, { type: "asc" }] }),
    prisma.user.findMany({ select: { id: true, name: true } }),
    prisma.productionLog.findMany({ include: { product: true } }),
  ]);

  const summaryMap = new Map<string, { month: string; product: string; quantity: number }>();
  for (const log of allLogs) {
    const month = log.date.toISOString().slice(0, 7);
    const label = productLabel(log.product);
    const key = `${month}__${label}`;
    const existing = summaryMap.get(key);
    if (existing) {
      existing.quantity += log.quantity;
    } else {
      summaryMap.set(key, { month, product: label, quantity: log.quantity });
    }
  }
  const monthlySummary = Array.from(summaryMap.values()).sort(
    (a, b) => b.month.localeCompare(a.month) || a.product.localeCompare(b.product)
  );

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const dailyMap = new Map<string, number>();
  for (const log of allLogs) {
    if (log.date < startOfMonth) continue;
    const day = log.date.toISOString().slice(0, 10);
    dailyMap.set(day, (dailyMap.get(day) || 0) + log.quantity);
  }
  const dailyChart = Array.from(dailyMap.entries())
    .map(([date, quantity]) => ({ date, quantity }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return NextResponse.json({
    logs: logs.map((l) => ({
      id: l.id,
      date: l.date,
      workerName: l.worker.name,
      size: l.product.size,
      style: l.product.style,
      type: l.product.type,
      quantity: l.quantity,
    })),
    total,
    page,
    pageSize,
    products: products.map((p) => ({ id: p.id, label: productLabel(p) })),
    workers,
    monthlySummary,
    dailyChart,
  });
}
