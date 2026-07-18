import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { productLabel, sizeTypeLabel } from "@/lib/product-label";

const PAYMENT_STATUSES = ["PAID", "PARTIAL", "UNPAID"] as const;

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const purchases = await prisma.rawMaterialPurchase.findMany({
    include: { supplier: true, product: true },
    orderBy: { purchaseDate: "desc" },
  });

  return NextResponse.json(
    purchases.map((p) => ({
      id: p.id,
      date: p.purchaseDate,
      supplierId: p.supplierId,
      supplierName: p.supplier.name,
      materialLabel: p.product ? productLabel(p.product) : sizeTypeLabel(p.size, p.type),
      size: p.size,
      type: p.type,
      quantity: p.quantity,
      unitCost: p.unitCost,
      shippingCost: p.shippingCost,
      totalCost: p.totalCost,
      amountPaid: p.amountPaid,
      balanceDue: p.balanceDue,
      paymentStatus: p.paymentStatus,
    }))
  );
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const supplierId = body?.supplierId as string | undefined;
  const size = (body?.size as string | undefined)?.trim();
  const type = (body?.type as string | undefined)?.trim();
  const quantity = Number(body?.quantity);
  const unitCost = Number(body?.unitCost);
  const shippingCost = Number(body?.shippingCost) || 0;
  const paymentStatus = body?.paymentStatus as string | undefined;
  const purchaseDate = body?.purchaseDate as string | undefined;

  if (
    !supplierId ||
    !size ||
    !type ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    !Number.isFinite(unitCost) ||
    unitCost < 0 ||
    !paymentStatus ||
    !PAYMENT_STATUSES.includes(paymentStatus as (typeof PAYMENT_STATUSES)[number])
  ) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const totalCost = quantity * unitCost + shippingCost;

  let amountPaid = Number(body?.amountPaid) || 0;
  if (paymentStatus === "PAID") amountPaid = totalCost;
  if (paymentStatus === "UNPAID") amountPaid = 0;
  amountPaid = Math.min(Math.max(amountPaid, 0), totalCost);
  const balanceDue = Math.max(totalCost - amountPaid, 0);
  const resolvedPurchaseDate = purchaseDate ? new Date(purchaseDate) : new Date();

  const purchase = await prisma.rawMaterialPurchase.create({
    data: {
      supplierId,
      size,
      type,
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

  const matchingProducts = await prisma.product.findMany({
    where: { size, type, isActive: true },
  });

  if (matchingProducts.length === 1) {
    await prisma.rawMaterialAllocation.create({
      data: {
        size,
        type,
        productId: matchingProducts[0].id,
        quantity,
        date: resolvedPurchaseDate,
      },
    });
  }

  return NextResponse.json(purchase, { status: 201 });
}
