import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => null);

  if (!("groupId" in (body || {}))) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }
  const groupId = body.groupId as string | null;

  try {
    const bill = await prisma.bill.update({ where: { id }, data: { groupId } });
    return NextResponse.json(bill);
  } catch {
    return NextResponse.json({ error: "Bill not found" }, { status: 404 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const bill = await prisma.bill.findUnique({ where: { id } });
  if (!bill) {
    return NextResponse.json({ error: "Bill not found" }, { status: 404 });
  }
  if (bill.balanceDue > 0) {
    return NextResponse.json(
      { error: "Settle the balance due before deleting this sale" },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.billItem.deleteMany({ where: { billId: id } });
    await tx.bill.delete({ where: { id } });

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
  });

  return NextResponse.json({ success: true });
}
