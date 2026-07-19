import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { parseDateRange } from "@/lib/date-range";

export async function DELETE(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const range = parseDateRange(req.url);
  if (!range) return NextResponse.json({ error: "Invalid date range" }, { status: 400 });

  const bills = await prisma.bill.findMany({
    where: { createdAt: { gte: range.startDate, lte: range.endDate } },
  });

  const deletable = bills.filter((b) => b.balanceDue === 0);
  const skippedCount = bills.length - deletable.length;

  await prisma.$transaction(async (tx) => {
    for (const bill of deletable) {
      await tx.billItem.deleteMany({ where: { billId: bill.id } });
      await tx.bill.delete({ where: { id: bill.id } });

      const balance = await tx.customerBalance.findUnique({
        where: { customerName: bill.customerName },
      });
      if (balance) {
        await tx.customerBalance.update({
          where: { customerName: bill.customerName },
          data: {
            totalBilled: Math.max(balance.totalBilled - bill.totalAmount, 0),
            totalPaid: Math.max(balance.totalPaid - bill.amountPaid, 0),
            balanceDue: Math.max(balance.balanceDue - bill.balanceDue, 0),
          },
        });
      }
    }
  });

  return NextResponse.json({ deletedCount: deletable.length, skippedCount });
}
