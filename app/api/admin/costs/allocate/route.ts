import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

type AllocationInput = { productId: string; quantity: number };

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const size = (body?.size as string | undefined)?.trim();
  const type = (body?.type as string | undefined)?.trim();
  const allocations = body?.allocations as AllocationInput[] | undefined;

  if (!size || !type || !Array.isArray(allocations) || allocations.length === 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  for (const a of allocations) {
    if (!a.productId || !Number.isFinite(a.quantity) || a.quantity <= 0) {
      return NextResponse.json({ error: "Invalid allocation entry" }, { status: 400 });
    }
  }

  const [purchasedAgg, allocatedAgg] = await Promise.all([
    prisma.rawMaterialPurchase.aggregate({
      _sum: { quantity: true },
      where: { size, type },
    }),
    prisma.rawMaterialAllocation.aggregate({
      _sum: { quantity: true },
      where: { size, type },
    }),
  ]);

  const purchased = purchasedAgg._sum.quantity || 0;
  const alreadyAllocated = allocatedAgg._sum.quantity || 0;
  const remaining = purchased - alreadyAllocated;
  const requested = allocations.reduce((sum, a) => sum + a.quantity, 0);

  if (requested > remaining) {
    return NextResponse.json(
      { error: `Only ${remaining} units remaining in the ${size} ${type} pool` },
      { status: 400 }
    );
  }

  const created = await prisma.$transaction(
    allocations.map((a) =>
      prisma.rawMaterialAllocation.create({
        data: { size, type, productId: a.productId, quantity: a.quantity },
      })
    )
  );

  return NextResponse.json(created, { status: 201 });
}
