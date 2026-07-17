import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const products = await prisma.product.findMany({
    orderBy: [{ size: "asc" }, { style: "asc" }, { type: "asc" }],
  });

  return NextResponse.json(products);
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
