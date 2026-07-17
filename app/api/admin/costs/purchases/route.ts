import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { productLabel } from "@/lib/product-label";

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
      productLabel: productLabel(p.product),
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
  const productId = body?.productId as string | undefined;
  const quantity = Number(body?.quantity);
  const unitCost = Number(body?.unitCost);
  const shippingCost = Number(body?.shippingCost) || 0;
  const paymentStatus = body?.paymentStatus as string | undefined;
  const purchaseDate = body?.purchaseDate as string | undefined;

  if (
    !supplierId ||
    !productId ||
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

  const purchase = await prisma.rawMaterialPurchase.create({
    data: {
      supplierId,
      productId,
      quantity,
      unitCost,
      shippingCost,
      totalCost,
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      paymentStatus: paymentStatus as "PAID" | "PARTIAL" | "UNPAID",
      amountPaid,
      balanceDue,
    },
  });

  return NextResponse.json(purchase, { status: 201 });
}
