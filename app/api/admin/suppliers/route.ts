import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const suppliers = await prisma.supplier.findMany({
    include: {
      purchases: { select: { balanceDue: true, totalCost: true, amountPaid: true } },
      handleCapPurchases: { select: { balanceDue: true, totalCost: true, amountPaid: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(
    suppliers.map((s) => {
      const all = [...s.purchases, ...s.handleCapPurchases];
      return {
        id: s.id,
        name: s.name,
        phone: s.phone,
        notes: s.notes,
        totalOwed: all.reduce((sum, p) => sum + p.balanceDue, 0),
        totalPurchased: all.reduce((sum, p) => sum + p.totalCost, 0),
        totalPaid: all.reduce((sum, p) => sum + p.amountPaid, 0),
      };
    })
  );
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const name = (body?.name as string | undefined)?.trim();
  if (!name) {
    return NextResponse.json({ error: "Supplier name is required" }, { status: 400 });
  }

  const supplier = await prisma.supplier.create({
    data: {
      name,
      phone: (body?.phone as string | undefined)?.trim() || null,
      notes: (body?.notes as string | undefined)?.trim() || null,
    },
  });

  return NextResponse.json(supplier, { status: 201 });
}
