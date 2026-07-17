import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const productId = body?.productId as string | undefined;
  const quantity = Number(body?.quantity);
  const unitCost = Number(body?.unitCost);
  const notes = (body?.notes as string | undefined)?.trim() || null;

  if (!productId || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitCost) || unitCost < 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const recoveredAmount = quantity * unitCost * 0.5;

  const sale = await prisma.wasteSale.create({
    data: {
      productId,
      quantity,
      recoveredAmount,
      notes,
    },
  });

  return NextResponse.json(sale, { status: 201 });
}
