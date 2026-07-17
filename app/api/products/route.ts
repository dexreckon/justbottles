import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const products = await prisma.product.findMany({
    where: { isActive: true },
    select: { id: true, size: true, style: true, type: true, pricePerUnit: true },
    orderBy: [{ size: "asc" }, { style: "asc" }, { type: "asc" }],
  });

  return NextResponse.json(products);
}
