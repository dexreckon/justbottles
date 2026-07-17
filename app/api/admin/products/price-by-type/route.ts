import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const size = body?.size as string | undefined;
  const type = body?.type as string | undefined;
  const pricePerUnit = Number(body?.pricePerUnit);

  if (!size || !type || !Number.isFinite(pricePerUnit) || pricePerUnit < 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const result = await prisma.product.updateMany({
    where: { size, type },
    data: { pricePerUnit },
  });

  return NextResponse.json({ updated: result.count });
}
