import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { productLabel, sizeTypeLabel } from "@/lib/product-label";

function csvEscape(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsvSection(title: string, headers: string[], rows: (string | number)[][]) {
  const lines = [
    `=== ${title} ===`,
    headers.join(","),
    ...rows.map((r) => r.map(csvEscape).join(",")),
  ];
  return lines.join("\n");
}

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [bills, productionLogs, wasteLogs, expenses, purchases, handleCapPurchases, debts] =
    await Promise.all([
      prisma.bill.findMany({
        include: { items: { include: { product: true } }, worker: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.productionLog.findMany({
        include: { product: true, worker: true },
        orderBy: { date: "desc" },
      }),
      prisma.wasteLog.findMany({
        include: { product: true, worker: true },
        orderBy: { date: "desc" },
      }),
      prisma.expense.findMany({ orderBy: { date: "desc" } }),
      prisma.rawMaterialPurchase.findMany({
        include: { supplier: true, product: true },
        orderBy: { purchaseDate: "desc" },
      }),
      prisma.handleCapPurchase.findMany({
        include: { supplier: true },
        orderBy: { purchaseDate: "desc" },
      }),
      prisma.debt.findMany({ include: { repayments: true }, orderBy: { createdAt: "desc" } }),
    ]);

  const salesRows: (string | number)[][] = [];
  for (const bill of bills) {
    for (const item of bill.items) {
      salesRows.push([
        bill.id,
        bill.createdAt.toISOString(),
        bill.customerName,
        productLabel(item.product),
        item.quantity,
        item.pricePerUnit,
        item.subtotal,
        bill.paymentMethod,
        bill.totalAmount,
        bill.amountPaid,
        bill.balanceDue,
        bill.worker.name,
      ]);
    }
  }
  const salesSection = toCsvSection(
    "SALES",
    [
      "Bill ID",
      "Date",
      "Customer",
      "Product",
      "Qty",
      "Price/Unit",
      "Subtotal",
      "Payment Method",
      "Bill Total",
      "Bill Paid",
      "Bill Balance",
      "Worker",
    ],
    salesRows
  );

  const productionSection = toCsvSection(
    "PRODUCTION",
    ["Date", "Worker", "Size", "Style", "Type", "Quantity"],
    productionLogs.map((l) => [
      l.date.toISOString(),
      l.worker.name,
      l.product.size,
      l.product.style ?? "",
      l.product.type,
      l.quantity,
    ])
  );

  const wasteSection = toCsvSection(
    "WASTE",
    ["Date", "Worker", "Size", "Style", "Type", "Quantity", "Notes"],
    wasteLogs.map((l) => [
      l.date.toISOString(),
      l.worker.name,
      l.product.size,
      l.product.style ?? "",
      l.product.type,
      l.quantity,
      l.notes ?? "",
    ])
  );

  const expensesSection = toCsvSection(
    "EXPENSES",
    ["Date", "Category", "Amount", "Description"],
    expenses.map((e) => [e.date.toISOString(), e.category, e.amount, e.description ?? ""])
  );

  const costsSection = toCsvSection(
    "COSTS",
    [
      "Date",
      "Supplier",
      "Material For",
      "Qty",
      "Unit Cost",
      "Shipping",
      "Total Cost",
      "Paid",
      "Balance",
      "Status",
    ],
    purchases.map((p) => [
      p.purchaseDate.toISOString(),
      p.supplier.name,
      p.product ? productLabel(p.product) : sizeTypeLabel(p.size, p.type),
      p.quantity,
      p.unitCost,
      p.shippingCost,
      p.totalCost,
      p.amountPaid,
      p.balanceDue,
      p.paymentStatus,
    ])
  );

  const handleCapSection = toCsvSection(
    "HANDLE CAPS",
    ["Date", "Supplier", "Qty", "Unit Cost", "Shipping", "Total Cost", "Paid", "Balance", "Status"],
    handleCapPurchases.map((h) => [
      h.purchaseDate.toISOString(),
      h.supplier.name,
      h.quantity,
      h.unitCost,
      h.shippingCost,
      h.totalCost,
      h.amountPaid,
      h.balanceDue,
      h.paymentStatus,
    ])
  );

  const debtsRows: (string | number)[][] = [];
  for (const debt of debts) {
    const totalRepaid = debt.repayments.reduce((sum, r) => sum + r.amount, 0);
    debtsRows.push([
      debt.lenderName,
      debt.principalAmount,
      debt.priority,
      totalRepaid,
      Math.max(debt.principalAmount - totalRepaid, 0),
      debt.notes ?? "",
    ]);
    for (const r of debt.repayments) {
      debtsRows.push([`  repayment (${debt.lenderName})`, r.amount, "", "", "", r.date.toISOString()]);
    }
  }
  const debtsSection = toCsvSection(
    "DEBTS",
    ["Lender", "Principal", "Priority", "Total Repaid", "Remaining", "Notes / Date"],
    debtsRows
  );

  const csv = [
    salesSection,
    "",
    productionSection,
    "",
    wasteSection,
    "",
    expensesSection,
    "",
    costsSection,
    "",
    handleCapSection,
    "",
    debtsSection,
  ].join("\n\n");

  const today = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="justbottles-backup-${today}.csv"`,
    },
  });
}
