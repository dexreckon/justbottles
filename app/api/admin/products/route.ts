import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [products, allocationTotals, productionTotals] = await Promise.all([
    prisma.product.findMany({
      orderBy: [{ size: "asc" }, { style: "asc" }, { type: "asc" }],
    }),
    prisma.rawMaterialAllocation.groupBy({
      by: ["productId"],
      _sum: { quantity: true },
    }),
    prisma.productionLog.groupBy({
      by: ["productId"],
      _sum: { quantity: true },
    }),
  ]);

  const allocatedMap = new Map(allocationTotals.map((a) => [a.productId, a._sum.quantity || 0]));
  const producedMap = new Map(productionTotals.map((p) => [p.productId, p._sum.quantity || 0]));

  return NextResponse.json(
    products.map((p) => {
      const allocated = allocatedMap.get(p.id) || 0;
      const produced = producedMap.get(p.id) || 0;
      return {
        ...p,
        rawMaterialStock: allocated - produced,
        bottlesMade: produced,
      };
    })
  );
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const size = (body?.size as string | undefined)?.trim();
  const style = (body?.style as string | null | undefined)?.trim?.() || null;

  if (!size) {
    return NextResponse.json({ error: "Size is required" }, { status: 400 });
  }

  const created = [];
  for (const type of ["Mix", "Pure"]) {
    const existing = await prisma.product.findFirst({ where: { size, style, type } });
    if (!existing) {
      created.push(
        await prisma.product.create({
          data: { size, style, type, pricePerUnit: 0 },
        })
      );
    }
  }

  return NextResponse.json(created, { status: 201 });
}
