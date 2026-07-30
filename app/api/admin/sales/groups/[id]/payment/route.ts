import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { applyPaymentToBill } from "@/lib/sale-payment";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: groupId } = await params;
  const body = await req.json().catch(() => null);
  const amount = Number(body?.amount);
  const notes = (body?.notes as string | undefined)?.trim() || null;

  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const bills = await prisma.bill.findMany({
    where: { groupId, balanceDue: { gt: 0 } },
    orderBy: { createdAt: "asc" },
  });

  const totalBalance = bills.reduce((sum, b) => sum + b.balanceDue, 0);
  if (amount > totalBalance) {
    return NextResponse.json(
      { error: `Amount exceeds the total balance due (${totalBalance})` },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    let remaining = amount;
    for (const bill of bills) {
      if (remaining <= 0) break;
      const { applied } = await applyPaymentToBill(tx, bill, remaining, notes);
      remaining -= applied;
    }
  });

  return NextResponse.json({ success: true });
}
