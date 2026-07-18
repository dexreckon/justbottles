import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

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
      supplierName: p.supplier.name,
      quantity: p.quantity,
      unitCost: p.unitCost,
      totalCost: p.totalCost,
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

  if (!supplierId || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitCost) || unitCost < 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const purchase = await prisma.handleCapPurchase.create({
    data: {
      supplierId,
      quantity,
      unitCost,
      totalCost: quantity * unitCost,
    },
  });

  return NextResponse.json(purchase, { status: 201 });
}
