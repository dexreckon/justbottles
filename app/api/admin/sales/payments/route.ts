import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const billId = body?.billId as string | undefined;
  const amount = Number(body?.amount);
  const notes = (body?.notes as string | undefined)?.trim() || null;

  if (!billId || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const bill = await prisma.bill.findUnique({ where: { id: billId } });
  if (!bill) {
    return NextResponse.json({ error: "Sale not found" }, { status: 404 });
  }
  if (amount > bill.balanceDue) {
    return NextResponse.json(
      { error: `Amount exceeds the balance due (${bill.balanceDue})` },
      { status: 400 }
    );
  }

  const newAmountPaid = bill.amountPaid + amount;
  const newBalance = bill.balanceDue - amount;

  const [updatedBill, payment] = await prisma.$transaction(async (tx) => {
    const updated = await tx.bill.update({
      where: { id: billId },
      data: { amountPaid: newAmountPaid, balanceDue: newBalance },
    });
    const created = await tx.salePayment.create({
      data: { billId, amount, notes },
    });

    const balance = await tx.customerBalance.findUnique({
      where: { customerName: bill.customerName },
    });
    if (balance) {
      await tx.customerBalance.update({
        where: { customerName: bill.customerName },
        data: {
          totalPaid: { increment: amount },
          balanceDue: Math.max(balance.balanceDue - amount, 0),
        },
      });
    }

    return [updated, created];
  });

  return NextResponse.json({ bill: updatedBill, payment }, { status: 201 });
}
