import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const amount = Number(body?.amount);
  const date = body?.date as string | undefined;

  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }

  const debt = await prisma.debt.findUnique({ where: { id } });
  if (!debt) {
    return NextResponse.json({ error: "Debt not found" }, { status: 404 });
  }

  const repaymentDate = date ? new Date(date) : new Date();

  const [repayment, expense] = await prisma.$transaction([
    prisma.debtRepayment.create({
      data: { debtId: id, amount, date: repaymentDate, addedToExpenses: true },
    }),
    prisma.expense.create({
      data: {
        category: "DEBT_REPAYMENT",
        amount,
        description: `Debt repayment - ${debt.lenderName}`,
        date: repaymentDate,
      },
    }),
  ]);

  return NextResponse.json({ repayment, expense }, { status: 201 });
}
