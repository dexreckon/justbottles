import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

const PAYMENT_STATUSES = ["PAID", "PARTIAL", "UNPAID"] as const;

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [purchases, soldAgg, settings] = await Promise.all([
    prisma.handleCapPurchase.findMany({
      include: { supplier: true },
      orderBy: { purchaseDate: "desc" },
    }),
    prisma.billItem.aggregate({
      _sum: { quantity: true },
      where: { hasHandleCap: true },
    }),
    prisma.handleCapSettings.findUnique({ where: { id: "singleton" } }),
  ]);

  const purchasedTotal = purchases.reduce((sum, p) => sum + p.quantity, 0);
  const sold = soldAgg._sum.quantity || 0;

  return NextResponse.json({
    purchases: purchases.map((p) => ({
      id: p.id,
      date: p.purchaseDate,
      supplierId: p.supplierId,
      supplierName: p.supplier.name,
      quantity: p.quantity,
      unitCost: p.unitCost,
      shippingCost: p.shippingCost,
      totalCost: p.totalCost,
      amountPaid: p.amountPaid,
      balanceDue: p.balanceDue,
      paymentStatus: p.paymentStatus,
    })),
    stock: purchasedTotal - sold,
    lastUnitCost: purchases[0]?.unitCost ?? 0,
    addOnPrice: settings?.addOnPrice ?? 0,
  });
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const supplierId = body?.supplierId as string | undefined;
  const quantity = Number(body?.quantity);
  const unitCost = Number(body?.unitCost);
  const shippingCost = Number(body?.shippingCost) || 0;
  const paymentStatus = body?.paymentStatus as string | undefined;
  const purchaseDate = body?.purchaseDate as string | undefined;

  if (
    !supplierId ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    !Number.isFinite(unitCost) ||
    unitCost < 0 ||
    !paymentStatus ||
    !PAYMENT_STATUSES.includes(paymentStatus as (typeof PAYMENT_STATUSES)[number])
  ) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const totalCost = quantity * unitCost;

  let amountPaid = Number(body?.amountPaid) || 0;
  if (paymentStatus === "PAID") amountPaid = totalCost;
  if (paymentStatus === "UNPAID") amountPaid = 0;
  amountPaid = Math.min(Math.max(amountPaid, 0), totalCost);
  const balanceDue = Math.max(totalCost - amountPaid, 0);
  const resolvedPurchaseDate = purchaseDate ? new Date(purchaseDate) : new Date();

  const purchase = await prisma.handleCapPurchase.create({
    data: {
      supplierId,
      quantity,
      unitCost,
      shippingCost,
      totalCost,
      purchaseDate: resolvedPurchaseDate,
      paymentStatus: paymentStatus as "PAID" | "PARTIAL" | "UNPAID",
      amountPaid,
      balanceDue,
    },
  });

  if (shippingCost > 0) {
    await prisma.expense.create({
      data: {
        category: "SHIPPING",
        amount: shippingCost,
        description: "Shipping — Handle Cap purchase",
        date: resolvedPurchaseDate,
      },
    });
  }

  return NextResponse.json(purchase, { status: 201 });
}
