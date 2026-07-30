import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: supplierId } = await params;
  const body = await req.json().catch(() => null);
  const amount = Number(body?.amount);
  const notes = (body?.notes as string | undefined)?.trim();

  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }

  const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
  if (!supplier) {
    return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
  }

  const purchase = await prisma.rawMaterialPurchase.create({
    data: {
      supplierId,
      size: "Other",
      type: "",
      description: notes || "Balance adjustment",
      quantity: 1,
      unitCost: amount,
      shippingCost: 0,
      totalCost: amount,
      paymentStatus: "UNPAID",
      amountPaid: 0,
      balanceDue: amount,
    },
  });

  return NextResponse.json(purchase, { status: 201 });
}
