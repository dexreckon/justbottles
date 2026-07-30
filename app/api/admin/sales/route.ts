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
  const paymentMethod = searchParams.get("paymentMethod");
  const customer = searchParams.get("customer");

  const where: Prisma.BillWhereInput = {};
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }
  if (paymentMethod) {
    where.paymentMethod = paymentMethod as "CASH" | "ONLINE" | "PARTIAL";
  }
  if (customer) {
    where.customerName = { contains: customer, mode: "insensitive" };
  }

  const [bills, customerBalances] = await Promise.all([
    prisma.bill.findMany({
      where,
      include: { items: { include: { product: true } }, worker: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.customerBalance.findMany({ orderBy: { balanceDue: "desc" } }),
  ]);

  return NextResponse.json({
    bills: bills.map((b) => ({
      id: b.id,
      date: b.createdAt,
      customerName: b.customerName,
      itemCount: b.items.length,
      groupId: b.groupId,
      discountAmount: b.discountAmount,
      totalAmount: b.totalAmount,
      paymentMethod: b.paymentMethod,
      amountPaid: b.amountPaid,
      balanceDue: b.balanceDue,
      workerName: b.worker.name,
      items: b.items.map((i) => ({
        productLabel: productLabel(i.product),
        quantity: i.quantity,
        pricePerUnit: i.pricePerUnit,
        hasHandleCap: i.hasHandleCap,
        handleCapPrice: i.handleCapPrice,
        subtotal: i.subtotal,
      })),
    })),
    customerBalances,
  });
}
