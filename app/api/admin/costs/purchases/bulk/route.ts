import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { parseDateRange } from "@/lib/date-range";

export async function DELETE(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const range = parseDateRange(req.url);
  if (!range) return NextResponse.json({ error: "Invalid date range" }, { status: 400 });

  const [materialPurchases, handleCapPurchases] = await Promise.all([
    prisma.rawMaterialPurchase.findMany({
      where: { purchaseDate: { gte: range.startDate, lte: range.endDate } },
    }),
    prisma.handleCapPurchase.findMany({
      where: { purchaseDate: { gte: range.startDate, lte: range.endDate } },
    }),
  ]);

  const deletableMaterial = materialPurchases.filter((p) => p.balanceDue === 0);
  const deletableHandleCap = handleCapPurchases.filter((p) => p.balanceDue === 0);
  const skippedCount =
    materialPurchases.length -
    deletableMaterial.length +
    (handleCapPurchases.length - deletableHandleCap.length);

  await prisma.$transaction(async (tx) => {
    for (const p of deletableMaterial) {
      await tx.supplierPayment.deleteMany({ where: { purchaseId: p.id } });
      await tx.rawMaterialPurchase.delete({ where: { id: p.id } });
    }
    for (const p of deletableHandleCap) {
      await tx.handleCapPayment.deleteMany({ where: { purchaseId: p.id } });
      await tx.handleCapPurchase.delete({ where: { id: p.id } });
    }
  });

  return NextResponse.json({
    deletedCount: deletableMaterial.length + deletableHandleCap.length,
    skippedCount,
  });
}
