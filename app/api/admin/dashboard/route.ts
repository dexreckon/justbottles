import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    todayProductionAgg,
    todaySalesAgg,
    todayExpensesAgg,
    todayBottlesSoldAgg,
    monthlyProductionLogs,
    monthlyRevenueAgg,
    monthlyExpensesAgg,
    monthlyRawCostsAgg,
    monthlyHandleCapCostsAgg,
    monthlyBottlesSoldAgg,
    customerBalanceAgg,
    supplierBalanceAgg,
    handleCapBalanceAgg,
    debts,
    cashAlertBills,
    monthlyWasteLogs,
  ] = await Promise.all([
    prisma.productionLog.aggregate({
      _sum: { quantity: true },
      where: { date: { gte: startOfToday } },
    }),
    prisma.bill.aggregate({
      _sum: { totalAmount: true },
      where: { createdAt: { gte: startOfToday } },
    }),
    prisma.expense.aggregate({
      _sum: { amount: true },
      where: { date: { gte: startOfToday } },
    }),
    prisma.billItem.aggregate({
      _sum: { quantity: true },
      where: { bill: { createdAt: { gte: startOfToday } } },
    }),
    prisma.productionLog.findMany({
      where: { date: { gte: startOfMonth } },
      include: { product: { select: { size: true } } },
    }),
    prisma.bill.aggregate({
      _sum: { totalAmount: true },
      where: { createdAt: { gte: startOfMonth } },
    }),
    prisma.expense.aggregate({
      _sum: { amount: true },
      where: { date: { gte: startOfMonth } },
    }),
    prisma.rawMaterialPurchase.aggregate({
      _sum: { totalCost: true },
      where: { purchaseDate: { gte: startOfMonth } },
    }),
    prisma.handleCapPurchase.aggregate({
      _sum: { totalCost: true },
      where: { purchaseDate: { gte: startOfMonth } },
    }),
    prisma.billItem.aggregate({
      _sum: { quantity: true },
      where: { bill: { createdAt: { gte: startOfMonth } } },
    }),
    prisma.customerBalance.aggregate({ _sum: { balanceDue: true } }),
    prisma.rawMaterialPurchase.aggregate({ _sum: { balanceDue: true } }),
    prisma.handleCapPurchase.aggregate({ _sum: { balanceDue: true } }),
    prisma.debt.findMany({ include: { repayments: true } }),
    prisma.bill.findMany({
      where: { workerCashAlert: true, workerCashAlertCleared: false },
      include: { worker: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.wasteLog.findMany({
      where: { date: { gte: startOfMonth } },
      include: { product: { select: { pricePerUnit: true } } },
    }),
  ]);

  const monthlyProductionBySize: Record<string, number> = {};
  let monthlyProductionTotal = 0;
  for (const log of monthlyProductionLogs) {
    monthlyProductionBySize[log.product.size] =
      (monthlyProductionBySize[log.product.size] || 0) + log.quantity;
    monthlyProductionTotal += log.quantity;
  }

  const monthlyRevenue = monthlyRevenueAgg._sum.totalAmount || 0;
  const monthlyExpenses = monthlyExpensesAgg._sum.amount || 0;
  const monthlyRawCosts =
    (monthlyRawCostsAgg._sum.totalCost || 0) + (monthlyHandleCapCostsAgg._sum.totalCost || 0);
  const netProfit = monthlyRevenue - monthlyRawCosts - monthlyExpenses;

  const activeDebtsRemaining = debts.reduce((sum, d) => {
    const repaid = d.repayments.reduce((s, r) => s + r.amount, 0);
    return sum + Math.max(d.principalAmount - repaid, 0);
  }, 0);

  const wasteTotal = monthlyWasteLogs.reduce((sum, w) => sum + w.quantity, 0);
  const wasteLostProfit = monthlyWasteLogs.reduce(
    (sum, w) => sum + w.quantity * w.product.pricePerUnit,
    0
  );

  return NextResponse.json({
    today: {
      production: todayProductionAgg._sum.quantity || 0,
      salesRevenue: todaySalesAgg._sum.totalAmount || 0,
      expenses: todayExpensesAgg._sum.amount || 0,
      bottlesSold: todayBottlesSoldAgg._sum.quantity || 0,
    },
    monthly: {
      productionTotal: monthlyProductionTotal,
      productionBySize: monthlyProductionBySize,
      revenue: monthlyRevenue,
      expenses: monthlyExpenses,
      rawMaterialCosts: monthlyRawCosts,
      bottlesSold: monthlyBottlesSoldAgg._sum.quantity || 0,
      netProfit,
    },
    balances: {
      outstandingCustomer: customerBalanceAgg._sum.balanceDue || 0,
      outstandingSupplier:
        (supplierBalanceAgg._sum.balanceDue || 0) + (handleCapBalanceAgg._sum.balanceDue || 0),
      activeDebtsRemaining,
    },
    cashAlerts: cashAlertBills.map((b) => ({
      id: b.id,
      workerName: b.worker.name,
      customerName: b.customerName,
      amount: b.amountPaid,
      createdAt: b.createdAt,
    })),
    waste: {
      totalBottles: wasteTotal,
      lostProfit: wasteLostProfit,
    },
  });
}
