import { NextResponse } from "next/server";
import { DebtPriority } from "@prisma/client";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

const PRIORITY_ORDER: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const debts = await prisma.debt.findMany({ include: { repayments: true } });

  const result = debts
    .map((d) => {
      const totalRepaid = d.repayments.reduce((sum, r) => sum + r.amount, 0);
      return {
        id: d.id,
        lenderName: d.lenderName,
        principalAmount: d.principalAmount,
        priority: d.priority,
        notes: d.notes,
        totalRepaid,
        remainingBalance: Math.max(d.principalAmount - totalRepaid, 0),
      };
    })
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

  return NextResponse.json(result);
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const lenderName = (body?.lenderName as string | undefined)?.trim();
  const principalAmount = Number(body?.principalAmount);
  const priority = (body?.priority as string | undefined) || "MEDIUM";
  const notes = (body?.notes as string | undefined)?.trim() || null;

  if (!lenderName || !Number.isFinite(principalAmount) || principalAmount <= 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const debt = await prisma.debt.create({
    data: {
      lenderName,
      principalAmount,
      priority: priority as DebtPriority,
      notes,
    },
  });

  return NextResponse.json(debt, { status: 201 });
}
