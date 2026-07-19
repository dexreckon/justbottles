import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const purchase = await prisma.rawMaterialPurchase.findUnique({ where: { id } });
  if (!purchase) {
    return NextResponse.json({ error: "Purchase not found" }, { status: 404 });
  }
  if (purchase.balanceDue > 0) {
    return NextResponse.json(
      { error: "Settle the balance due before deleting this purchase" },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.supplierPayment.deleteMany({ where: { purchaseId: id } });
    await tx.rawMaterialPurchase.delete({ where: { id } });
  });

  return NextResponse.json({ success: true });
}
