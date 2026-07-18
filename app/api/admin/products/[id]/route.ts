import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => null);

  const data: {
    pricePerUnit?: number;
    costPerUnit?: number;
    supportsHandleCap?: boolean;
    isActive?: boolean;
  } = {};
  if (typeof body?.pricePerUnit === "number" && body.pricePerUnit >= 0) {
    data.pricePerUnit = body.pricePerUnit;
  }
  if (typeof body?.costPerUnit === "number" && body.costPerUnit >= 0) {
    data.costPerUnit = body.costPerUnit;
  }
  if (typeof body?.isActive === "boolean") {
    data.isActive = body.isActive;
  }
  if (typeof body?.supportsHandleCap === "boolean") {
    data.supportsHandleCap = body.supportsHandleCap;
  }
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  try {
    const product = await prisma.product.update({ where: { id }, data });
    return NextResponse.json(product);
  } catch {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
}
