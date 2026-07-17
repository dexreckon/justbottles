import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const purchaseId = body?.purchaseId as string | undefined;
  const amount = Number(body?.amount);
  const notes = (body?.notes as string | undefined)?.trim() || null;

  if (!purchaseId || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const purchase = await prisma.rawMaterialPurchase.findUnique({ where: { id: purchaseId } });
  if (!purchase) {
    return NextResponse.json({ error: "Purchase not found" }, { status: 404 });
  }

  const newAmountPaid = Math.min(purchase.amountPaid + amount, purchase.totalCost);
  const newBalance = Math.max(purchase.totalCost - newAmountPaid, 0);
  const newStatus = newBalance <= 0 ? "PAID" : newAmountPaid > 0 ? "PARTIAL" : "UNPAID";

  const [updatedPurchase, payment] = await prisma.$transaction([
    prisma.rawMaterialPurchase.update({
      where: { id: purchaseId },
      data: { amountPaid: newAmountPaid, balanceDue: newBalance, paymentStatus: newStatus },
    }),
    prisma.supplierPayment.create({
      data: {
        supplierId: purchase.supplierId,
        purchaseId,
        amount,
        notes,
      },
    }),
  ]);

  return NextResponse.json({ purchase: updatedPurchase, payment }, { status: 201 });
}
