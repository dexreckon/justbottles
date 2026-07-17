import { NextResponse } from "next/server";
import { Prisma, ExpenseCategory } from "@prisma/client";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");

  const where: Prisma.ExpenseWhereInput = {};
  if (category) where.category = category as ExpenseCategory;
  if (startDate || endDate) {
    where.date = {};
    if (startDate) where.date.gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      where.date.lte = end;
    }
  }

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [expenses, monthlyExpenses] = await Promise.all([
    prisma.expense.findMany({ where, orderBy: { date: "desc" } }),
    prisma.expense.findMany({ where: { date: { gte: startOfMonth } } }),
  ]);

  const monthlySummary: Record<string, number> = {};
  let grandTotal = 0;
  for (const e of monthlyExpenses) {
    monthlySummary[e.category] = (monthlySummary[e.category] || 0) + e.amount;
    grandTotal += e.amount;
  }

  return NextResponse.json({ expenses, monthlySummary, grandTotal });
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const category = body?.category as string | undefined;
  const amount = Number(body?.amount);
  const description = (body?.description as string | undefined)?.trim() || null;
  const date = body?.date as string | undefined;

  if (!category || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const expense = await prisma.expense.create({
    data: {
      category: category as ExpenseCategory,
      amount,
      description,
      date: date ? new Date(date) : new Date(),
    },
  });

  return NextResponse.json(expense, { status: 201 });
}
